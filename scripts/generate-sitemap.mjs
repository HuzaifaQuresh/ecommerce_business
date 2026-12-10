/**
 * Build-time sitemap (pure Node, no Vite).
 * Extracts product slugs from catalog sources and writes public/sitemap.xml.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://smartzone.pk";

const TOP_LEVEL_CATEGORIES = [
  "Development Boards",
  "Engineering Services",
  "Accessories",
  "Camera Solutions",
  "IoT Solutions",
  "Robotics",
  "PCB Assembly Line",
  "Smart Boards",
  "Tuya Smart Sensors",
  "Smart Home Automation",
  "IoT Sensors",
  "Tuya Sensors",
  "Gateways",
];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function urlEntry(loc, priority, changefreq = "weekly") {
  const today = new Date().toISOString().slice(0, 10);
  return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
}

const productMeta = new Map();

function rememberProduct(slug, image_url) {
  if (!slug) return;
  const prev = productMeta.get(slug);
  if (!prev?.image_url && image_url) productMeta.set(slug, { slug, image_url });
  else if (!prev) productMeta.set(slug, { slug, image_url: image_url || "" });
}

function slugAllowedOnStorefront(slug) {
  if (!slug || slug.startsWith("demo-") || slug.startsWith("test-") || slug.startsWith("mock-")) {
    return false;
  }
  return true;
}

function extractSlugs(filePath) {
  const text = readFileSync(filePath, "utf8");
  const slugs = new Set();
  const blockRe =
    /slug\s*:\s*["'`]([^"'`]+)["'`][\s\S]*?image_url:\s*["'`]([^"'`]*)["'`]/g;
  let match;
  while ((match = blockRe.exec(text))) {
    const slug = match[1].trim();
    const image_url = match[2].trim();
    if (
      slug &&
      !slug.startsWith("mock-") &&
      !slug.startsWith("test-") &&
      !slug.startsWith("demo-")
    ) {
      slugs.add(slug);
      rememberProduct(slug, image_url);
    }
  }
  const slugOnly = /slug\s*:\s*["'`]([^"'`]+)["'`]/g;
  while ((match = slugOnly.exec(text))) {
    const slug = match[1].trim();
    if (slug && !slug.startsWith("mock-") && !slug.startsWith("test-")) {
      slugs.add(slug);
      rememberProduct(slug, productMeta.get(slug)?.image_url || "");
    }
  }
  return slugs;
}

const entries = [
  urlEntry(`${SITE}/`, "1.0", "daily"),
  urlEntry(`${SITE}/smartzone`, "0.95", "weekly"),
  urlEntry(`${SITE}/products`, "0.9", "daily"),
  urlEntry(`${SITE}/iot-solutions`, "0.9", "weekly"),
  urlEntry(`${SITE}/pcb`, "0.9", "weekly"),
  urlEntry(`${SITE}/iot-sensors`, "0.95", "weekly"),
  urlEntry(`${SITE}/smart-home`, "0.95", "weekly"),
  urlEntry(`${SITE}/zigbee-sensors`, "0.95", "weekly"),
  urlEntry(`${SITE}/wifi-sensors`, "0.95", "weekly"),
  urlEntry(`${SITE}/mqtt-sensors`, "0.95", "weekly"),
  urlEntry(`${SITE}/tuya-sensors`, "0.95", "weekly"),
  urlEntry(`${SITE}/iot-devices`, "0.95", "weekly"),
  urlEntry(`${SITE}/automations`, "0.95", "weekly"),
];

// PCB design service pages (/pcb-services/<slug>) — slugs from src/lib/pcb-design-services.ts
{
  const svcText = readFileSync(join(root, "src/lib/pcb-design-services.ts"), "utf8");
  for (const m of svcText.matchAll(/^ {4}slug: "([a-z0-9-]+)",\r?$/gm)) {
    entries.push(urlEntry(`${SITE}/pcb-services/${m[1]}`, "0.85", "monthly"));
  }
}


const slugFiles = [
  join(root, "src/lib/tuya-catalog-data.ts"),
  join(root, "src/lib/mock-catalog.ts"),
];

/**
 * Built-in products hidden from the shop (outside the shop menu categories, or "In stock" with
 * 0 left) are left out. Needs the TypeScript catalogue, so the build runs this file with tsx;
 * under plain node the filter is skipped.
 */
let isHiddenBuiltin = () => false;
try {
  const [{ TUYA_PRODUCTS }, { STATIC_MOCK_PRODUCTS }, { shopCategoryOf }] = await Promise.all([
    import("../src/lib/tuya-catalog-data.ts"),
    import("../src/lib/mock-catalog.ts"),
    import("../src/lib/categories.ts"),
  ]);
  const hidden = new Set();
  for (const p of [...TUYA_PRODUCTS, ...STATIC_MOCK_PRODUCTS]) {
    const soldOut = (p.availability || "in_stock") === "in_stock" && !(Number(p.stock) > 0);
    if (!shopCategoryOf(String(p.category ?? ""), String(p.title ?? "")) || soldOut) {
      hidden.add(p.slug);
    }
  }
  isHiddenBuiltin = (slug) => hidden.has(slug);
} catch (err) {
  console.warn("[seo] shop-category filter skipped:", err instanceof Error ? err.message : err);
}

const seen = new Set();
for (const file of slugFiles) {
  try {
    for (const slug of extractSlugs(file)) {
      if (seen.has(slug)) continue;
      if (!slugAllowedOnStorefront(slug)) continue;
      if (isHiddenBuiltin(slug)) continue;
      seen.add(slug);
      entries.push(urlEntry(`${SITE}/products/${encodeURIComponent(slug)}`, "0.6"));
    }
  } catch (err) {
    console.warn(`[seo] skip ${file}:`, err instanceof Error ? err.message : err);
  }
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>
`;

const out = join(root, "public", "sitemap.xml");
writeFileSync(out, xml, "utf8");
console.log(`[seo] wrote ${out} (${entries.length} URLs, ${seen.size} products)`);
