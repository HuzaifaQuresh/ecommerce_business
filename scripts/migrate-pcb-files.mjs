#!/usr/bin/env node
/**
 * Move PCB customer uploads out of the PUBLIC product-images bucket into the PRIVATE pcb-files
 * bucket (same path, so old inbox messages still resolve via the staff signed-URL download).
 *
 * Before Dec 2026 a failed upload to pcb-files fell back to product-images/pcb-quotes/…, which
 * is publicly readable. Files already in pcb-files need no move: the bucket itself is made
 * private by supabase/migrations/20261202020000_private_pcb_files.sql.
 *
 * Usage (owner, with the service-role key in .env — never commit it):
 *   node scripts/migrate-pcb-files.mjs            # dry run: list what would move
 *   node scripts/migrate-pcb-files.mjs --apply    # copy, verify size, then delete the public copy
 */
import { loadEnv } from "vite";
import { createClient } from "@supabase/supabase-js";

const APPLY = process.argv.includes("--apply");
const SOURCE = "product-images";
const TARGET = "pcb-files";
const ROOT = "pcb-quotes";

const env = loadEnv("production", process.cwd(), "");
const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false } });

async function listAll(bucket, prefix) {
  const out = [];
  const { data, error } = await sb.storage.from(bucket).list(prefix, { limit: 1000 });
  if (error) throw new Error(`${bucket}/${prefix}: ${error.message}`);
  for (const item of data ?? []) {
    const path = `${prefix}/${item.name}`;
    if (item.id == null) out.push(...(await listAll(bucket, path))); // folder
    else out.push({ path, size: item.metadata?.size ?? null });
  }
  return out;
}

const { data: bucket } = await sb.storage.getBucket(TARGET);
if (!bucket) {
  console.error(`Bucket ${TARGET} does not exist — run the migration first.`);
  process.exit(1);
}
if (bucket.public) {
  console.error(`Bucket ${TARGET} is still PUBLIC — run 20261202020000_private_pcb_files.sql first.`);
  process.exit(1);
}

const files = await listAll(SOURCE, ROOT);
console.log(`${files.length} PCB file(s) found in public ${SOURCE}/${ROOT}/`);
let moved = 0;
for (const f of files) {
  console.log(`${APPLY ? "moving" : "would move"}: ${f.path} (${f.size ?? "?"} bytes)`);
  if (!APPLY) continue;
  const { data: blob, error: dlErr } = await sb.storage.from(SOURCE).download(f.path);
  if (dlErr || !blob) {
    console.error("  download failed:", dlErr?.message);
    continue;
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const { error: upErr } = await sb.storage.from(TARGET).upload(f.path, bytes, {
    upsert: true,
    contentType: "application/octet-stream",
  });
  if (upErr) {
    console.error("  upload failed:", upErr.message);
    continue;
  }
  const { data: check, error: chkErr } = await sb.storage.from(TARGET).download(f.path);
  if (chkErr || !check || check.size !== bytes.byteLength) {
    console.error("  verification failed — public copy kept");
    continue;
  }
  const { error: rmErr } = await sb.storage.from(SOURCE).remove([f.path]);
  if (rmErr) console.error("  copied, but could not delete public copy:", rmErr.message);
  else moved += 1;
}
console.log(APPLY ? `Done: ${moved}/${files.length} moved.` : "Dry run only. Re-run with --apply to move.");
