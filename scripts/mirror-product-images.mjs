/**
 * Mirror external product image_url into Supabase storage (requires service role).
 * Usage: node scripts/mirror-product-images.mjs --slug tysh-c516 --url https://...
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnv() {
  try {
    const text = readFileSync(join(root, ".env"), "utf8");
    for (const line of text.split("\n")) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (!m) continue;
      const k = m[1].trim();
      const v = m[2].trim().replace(/^["']|["']$/g, "");
      if (!process.env[k]) process.env[k] = v;
    }
  } catch {
    /* optional */
  }
}

loadEnv();

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const args = process.argv.slice(2);
const slugIdx = args.indexOf("--slug");
const urlIdx = args.indexOf("--url");
const slug = slugIdx >= 0 ? args[slugIdx + 1] : "";
const imageUrl = urlIdx >= 0 ? args[urlIdx + 1] : "";

if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}
if (!slug || !imageUrl) {
  console.error("Usage: node scripts/mirror-product-images.mjs --slug <slug> --url <https-image>");
  process.exit(1);
}

const safeSlug = slug.replace(/[^a-z0-9-]/gi, "-").toLowerCase();
const path = `products/${safeSlug}.webp`;

const res = await fetch(imageUrl);
if (!res.ok) {
  console.error("Download failed", res.status);
  process.exit(1);
}
const bytes = new Uint8Array(await res.arrayBuffer());

const uploadUrl = `${url.replace(/\/$/, "")}/storage/v1/object/product-images/${path}`;
const up = await fetch(uploadUrl, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${key}`,
    apikey: key,
    "Content-Type": "image/webp",
    "x-upsert": "true",
  },
  body: bytes,
});
if (!up.ok) {
  console.error("Upload failed", await up.text());
  process.exit(1);
}

const publicUrl = `${url.replace(/\/$/, "")}/storage/v1/object/public/product-images/${path}`;
console.log("OK", publicUrl);
