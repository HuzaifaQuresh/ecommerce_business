import { test } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import {
  findPcbRefInText,
  newPcbObjectPath,
  parsePcbRef,
  sanitizeAttachmentRef,
  sniffMatchesExtension,
  toPcbRef,
} from "../src/lib/pcb-file-ref";
import { loadGerberZipEntriesFromBuffer, ZIP_LIMITS, ZipLimitError } from "../src/lib/zip-archive";

test("new object paths are unguessable and stay under pcb-quotes/", () => {
  const p = newPcbObjectPath(
    "My Board (v2).ZIP",
    new Date("2026-12-02T00:00:00Z"),
    "0b7c2c1e-0000-4000-8000-000000000001",
  );
  assert.equal(p, "pcb-quotes/2026-12/0b7c2c1e-0000-4000-8000-000000000001-my-board-v2-.zip");
  assert.notEqual(newPcbObjectPath("a.zip"), newPcbObjectPath("a.zip"));
});

test("refs round-trip; traversal and foreign buckets are rejected", () => {
  const ref = toPcbRef("pcb-quotes/2026-12/abc-board.zip");
  assert.deepEqual(parsePcbRef(ref), {
    bucket: "pcb-files",
    path: "pcb-quotes/2026-12/abc-board.zip",
  });
  assert.equal(parsePcbRef("pcb-file://pcb-files/pcb-quotes/../secrets.txt"), null);
  assert.equal(parsePcbRef("pcb-file://avatars/pcb-quotes/x.zip"), null);
  assert.equal(parsePcbRef("pcb-file://pcb-files/other/x.zip"), null);
});

test("legacy public URLs to our buckets become refs; other links are dropped", () => {
  const legacy =
    "https://abcd.supabase.co/storage/v1/object/public/pcb-files/pcb-quotes/1789-board.zip";
  assert.deepEqual(parsePcbRef(legacy), { bucket: "pcb-files", path: "pcb-quotes/1789-board.zip" });
  const fallback =
    "https://abcd.supabase.co/storage/v1/object/public/product-images/pcb-quotes/1789-board.zip";
  assert.equal(parsePcbRef(fallback)?.bucket, "product-images");
  assert.equal(sanitizeAttachmentRef("https://evil.example.com/pcb-quotes/x.zip"), null);
  assert.equal(
    sanitizeAttachmentRef(
      "http://abcd.supabase.co/storage/v1/object/public/pcb-files/pcb-quotes/x.zip",
    ),
    null,
  );
  assert.equal(sanitizeAttachmentRef("javascript:alert(1)"), null);
  assert.equal(sanitizeAttachmentRef(legacy), "pcb-file://pcb-files/pcb-quotes/1789-board.zip");
});

test("message parsing ignores customer-typed links and finds our file", () => {
  const body =
    "Please see https://evil.example.com/free.zip\n\nAttachment: board.zip (1.2 MB)\nFile: pcb-file://pcb-files/pcb-quotes/2026-12/abc-board.zip";
  const found = findPcbRefInText(body);
  assert.equal(found?.ref.path, "pcb-quotes/2026-12/abc-board.zip");
  assert.equal(findPcbRefInText("only https://evil.example.com/x.zip here"), null);
});

test("file content must match the extension", () => {
  const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
  const rar = new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0, 0]);
  const html = new TextEncoder().encode("<!DOCTYPE html><script>");
  const csv = new TextEncoder().encode("Designator,Comment");
  assert.equal(sniffMatchesExtension("a.zip", zip), true);
  assert.equal(sniffMatchesExtension("a.zip", html), false);
  assert.equal(sniffMatchesExtension("a.rar", rar), true);
  assert.equal(sniffMatchesExtension("bom.csv", csv), true);
  assert.equal(sniffMatchesExtension("bom.csv", html), false);
  assert.equal(sniffMatchesExtension("bom.csv", zip), false);
  assert.equal(sniffMatchesExtension("x.exe", zip), false);
});

async function zipOf(files: Record<string, string | Uint8Array>): Promise<ArrayBuffer> {
  const z = new JSZip();
  for (const [name, content] of Object.entries(files)) z.file(name, content);
  return z.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}

test("zip bomb: a single huge entry is refused", async () => {
  const huge = "A".repeat(ZIP_LIMITS.maxEntryBytes + 1024);
  const buf = await zipOf({ "top.gtl": huge });
  assert.ok(buf.byteLength < 1024 * 1024, "compressed bomb is small");
  await assert.rejects(loadGerberZipEntriesFromBuffer(buf), ZipLimitError);
});

test("too many entries are refused", async () => {
  const files: Record<string, string> = {};
  for (let i = 0; i <= ZIP_LIMITS.maxEntries; i += 1) files[`f${i}.gbr`] = "G04*";
  await assert.rejects(loadGerberZipEntriesFromBuffer(await zipOf(files)), ZipLimitError);
});

test("nested zips are read one level deep only (no recursion bombs)", async () => {
  const level3 = await zipOf({ "deep.gtl": "G04 deep*" });
  const level2 = await zipOf({ "inner.zip": new Uint8Array(level3), "mid.gtl": "G04 mid*" });
  const level1 = await zipOf({ "project.zip": new Uint8Array(level2), "top.gtl": "G04 top*" });
  const entries = await loadGerberZipEntriesFromBuffer(level1);
  const names = entries.map((e) => e.base).sort();
  assert.deepEqual(names, ["mid.gtl", "top.gtl"]);
});
