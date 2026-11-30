/**
 * Build-time storefront visibility (mirrors src/lib storefront rules).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const BLOCKED = ["images.unsplash.com", "plus.unsplash.com"];
const TRUSTED_HOSTS = [
  "sperknmkbyrbmebipnfq.supabase.co",
  "smartzone.pk",
  "daraz.pk",
  "alicdn.com",
  "alibaba.com",
  "tuya.com",
  "pakronics.com",
  "robocraft.pk",
];

export function loadLowQualityTyshSkus() {
  const text = readFileSync(join(root, "src/lib/tysh-low-quality-packshots.ts"), "utf8");
  const skus = new Set();
  for (const m of text.matchAll(/"([A-Z0-9][^"]*)"/g)) skus.add(m[1]);
  return skus;
}

function tyshSkuFromSlug(slug) {
  const m = String(slug || "")
    .trim()
    .toLowerCase()
    .match(/^tysh-([a-z0-9-]+)$/);
  return m ? m[1].toUpperCase() : null;
}

function isBlocked(url) {
  const lower = String(url || "").toLowerCase();
  return BLOCKED.some((h) => lower.includes(h));
}

function isTrustedHost(hostname) {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  return TRUSTED_HOSTS.some((a) => host === a.replace(/^www\./, "") || host.endsWith(`.${a.replace(/^www\./, "")}`));
}

export function isAcceptableImageUrl(url) {
  if (!url?.trim()) return false;
  if (isBlocked(url)) return false;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "https:") return false;
    if (u.hostname.includes("supabase.co") && u.pathname.includes("/storage/")) return true;
    if (isTrustedHost(u.hostname)) return true;
    return /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(u.pathname);
  } catch {
    return false;
  }
}

export function isTyshLowPackshot(url, lowSkus, sku) {
  if (!url?.includes("/product-images/tysh/")) return false;
  if (!sku || !lowSkus.has(sku)) return false;
  return url.toUpperCase().includes(`TYSH-${sku}`);
}

/** @param {{ slug, image_url?, gallery_urls? }} product */
export function isStorefrontListed(product, lowSkus = loadLowQualityTyshSkus()) {
  const sku = tyshSkuFromSlug(product.slug);
  const gallery = Array.isArray(product.gallery_urls) ? product.gallery_urls : [];
  const candidates = [product.image_url, ...gallery];
  if (sku && !lowSkus.has(sku)) {
    const base = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "https://sperknmkbyrbmebipnfq.supabase.co";
    candidates.push(`${base.replace(/\/$/, "")}/storage/v1/object/public/product-images/tysh/TYSH-${sku}.png`);
  }
  for (const raw of candidates) {
    if (!raw) continue;
    if (isTyshLowPackshot(raw, lowSkus, sku)) continue;
    if (isAcceptableImageUrl(raw)) return true;
  }
  return false;
}
