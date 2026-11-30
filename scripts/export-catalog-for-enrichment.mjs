/**
 * Export merged catalog (Tuya TS + hardware mock) for image/price enrichment.
 * Usage: node scripts/export-catalog-for-enrichment.mjs [out.csv]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isStorefrontListed, loadLowQualityTyshSkus } from "./catalog-visibility.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = process.argv[2] || join(root, "catalog-enrichment-export.csv");

function extractProductBlocks(text) {
  const products = [];
  const re = /\{\s*id:\s*["'`]([^"'`]+)["'`][\s\S]*?slug:\s*["'`]([^"'`]+)["'`][\s\S]*?title:\s*["'`]([^"'`]+)["'`][\s\S]*?category:\s*["'`]([^"'`]+)["'`][\s\S]*?image_url:\s*["'`]([^"'`]+)["'`]/g;
  let m;
  while ((m = re.exec(text))) {
    products.push({
      id: m[1],
      slug: m[2],
      title: m[3],
      category: m[4],
      image_url: m[5],
      gallery_urls: [],
    });
  }
  return products;
}

const bySlug = new Map();
for (const file of ["src/lib/tuya-catalog-data.ts", "src/lib/mock-catalog.ts"]) {
  try {
    const text = readFileSync(join(root, file), "utf8");
    for (const p of extractProductBlocks(text)) {
      if (p.slug.startsWith("mock-") || p.slug.startsWith("test-")) continue;
      bySlug.set(p.slug, p);
    }
  } catch (err) {
    console.warn("skip", file, err.message);
  }
}

const low = loadLowQualityTyshSkus();
const rows = [["slug", "title", "category", "image_url", "gallery_urls", "visible_on_store", "image_issue"]];

for (const p of [...bySlug.values()].sort((a, b) => a.slug.localeCompare(b.slug))) {
  const visible = isStorefrontListed(p, low);
  let issue = visible ? "ok" : "missing";
  if (!visible && p.image_url?.includes("unsplash")) issue = "placeholder";
  if (!visible && p.slug.startsWith("tysh-") && low.has(p.slug.replace(/^tysh-/, "").toUpperCase().replace(/-/g, "-"))) {
    const sku = p.slug.replace(/^tysh-/, "").toUpperCase();
    if (low.has(sku)) issue = "bad_tysh_crop";
  }
  rows.push([
    p.slug,
    p.title,
    p.category,
    p.image_url || "",
    "",
    visible ? "yes" : "no",
    issue,
  ]);
}

const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
writeFileSync(out, "\uFEFF" + csv, "utf8");
console.log(`Wrote ${rows.length - 1} products → ${out}`);
