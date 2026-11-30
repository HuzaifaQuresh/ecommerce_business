/** Responsive, compressed image URLs for product UI (Unsplash + Supabase-friendly). */

import { TYSH_LOW_QUALITY_PACKSHOT_SKUS } from "@/lib/tysh-low-quality-packshots";
import { TYSH_CLEAN_IMAGE_SKUS } from "@/lib/tysh-clean-images";
import {
  isAcceptableStorefrontImageUrl,
  isBlockedPlaceholderImage,
} from "@/lib/storefront-image-policy";

export type ProductImageSize = "thumb" | "card" | "detail" | "hero" | "banner";

const SIZE: Record<
  ProductImageSize,
  { w: number; q: number; fit: "crop" | "max"; supabaseResize: "contain" | "cover" }
> = {
  thumb: { w: 96, q: 68, fit: "crop", supabaseResize: "cover" },
  card: { w: 360, q: 70, fit: "crop", supabaseResize: "contain" },
  detail: { w: 720, q: 75, fit: "crop", supabaseResize: "contain" },
  // Full-bleed marketing frames — cover fills the slot (no side/top bars).
  hero: { w: 1600, q: 78, fit: "crop", supabaseResize: "cover" },
  banner: { w: 1400, q: 78, fit: "crop", supabaseResize: "cover" },
};

export const PRODUCT_IMAGE_PLACEHOLDER = "/placeholder-product.svg";

/** Supabase uploads are webp; some DB rows lack the file extension in the public URL (400 without it). */
function supabaseProjectUrl(): string | null {
  const raw =
    (typeof import.meta !== "undefined" && (import.meta as { env?: Record<string, string> }).env?.VITE_SUPABASE_URL) ||
    (typeof process !== "undefined" && process.env?.SUPABASE_URL);
  if (!raw?.startsWith("https://")) return null;
  return raw.replace(/\/$/, "");
}

const TYSH_SKU_FALLBACK: Record<string, string> = {
  CB08: "CB10",
  LA06: "LWB16",
};

/** Clean product photo cut from the TYSH catalogue (no headings, prices or watermark). */
export const TYSH_CLEAN_IMAGE_DIR = "/product-images/tysh-v2/";

function tyshPackshotUrl(sku: string): string | null {
  if (!sku) return null;
  const key = sku.toUpperCase();
  if (TYSH_CLEAN_IMAGE_SKUS.has(key)) return `${TYSH_CLEAN_IMAGE_DIR}TYSH-${key}.webp`;
  const base = supabaseProjectUrl();
  if (!base) return null;
  const resolved = TYSH_SKU_FALLBACK[key] ?? key;
  return `${base}/storage/v1/object/public/product-images/tysh/TYSH-${resolved}.png`;
}

/** Extract TYSH SKU from slug, title, or specs model. */
export function tyshSkuFromProduct(input: {
  slug?: string | null;
  title?: string | null;
  specs?: Record<string, string> | null;
}): string | null {
  const slug = input.slug?.trim().toLowerCase() ?? "";
  const m = slug.match(/^tysh-([a-z0-9-]+)$/);
  if (m) return m[1].toUpperCase();

  const fromTitle = input.title?.match(/\bTYSH-([A-Z0-9-]+)\b/i)?.[1];
  if (fromTitle) return fromTitle.toUpperCase();

  const model = input.specs?.Model ?? input.specs?.model;
  const fromModel = model?.match(/\bTYSH-([A-Z0-9-]+)\b/i)?.[1];
  if (fromModel) return fromModel.toUpperCase();

  return null;
}

/** Canonical Tuya SKU packshots in storage (`tysh/TYSH-*.png`). */
export function tyshImageUrlFromSlug(slug: string | null | undefined): string | null {
  const sku = tyshSkuFromProduct({ slug });
  return sku ? tyshPackshotUrl(sku) : null;
}

function tyshPackshotSkuFromUrl(url: string): string | null {
  const m = url.match(/\/product-images\/tysh\/TYSH-([^.?]+)\.png/i);
  return m?.[1]?.toUpperCase() ?? null;
}

export function isLowQualityTyshPackshotUrl(url: string | null | undefined): boolean {
  if (!url?.includes("/product-images/tysh/")) return false;
  const sku = tyshPackshotSkuFromUrl(url);
  return Boolean(sku && TYSH_LOW_QUALITY_PACKSHOT_SKUS.has(sku));
}

export function tyshImageUrlFromProduct(input: {
  slug?: string | null;
  title?: string | null;
  specs?: Record<string, string> | null;
  category?: string | null;
}): string | null {
  const sku = tyshSkuFromProduct(input);
  if (sku) return tyshPackshotUrl(sku);

  const base = supabaseProjectUrl();
  if (!base) return null;
  const slug = input.slug?.toLowerCase() ?? "";
  if (slug.startsWith("lock-stand") || input.category === "Mounting Hardware") {
    return `${base}/storage/v1/object/public/product-images/tysh/TYSH-LWB16.png`;
  }
  return null;
}

function isGenericStockImage(url: string | null | undefined): boolean {
  if (!url?.trim()) return true;
  return url.includes("images.unsplash.com");
}

/** Force real packshots on catalog/DB rows still using stock placeholders. */
export function enrichCatalogProductImage<T extends {
  slug?: string;
  title?: string;
  image_url?: string | null;
  gallery_urls?: string[] | null;
  category?: string | null;
  specs?: Record<string, string> | null;
}>(row: T): T {
  const resolved = resolveProductImageForRow(row);
  if (!resolved) return row;
  const current = normalizeStorageImageUrl(row.image_url);
  const shouldReplace =
    isGenericStockImage(current) ||
    (current && productImageRank(resolved) > productImageRank(current));
  if (shouldReplace) {
    return { ...row, image_url: resolved };
  }
  return row;
}

export function resolveProductImageForRow(row: {
  slug?: string | null;
  title?: string | null;
  image_url?: string | null;
  gallery_urls?: string[] | null;
  category?: string | null;
  specs?: Record<string, string> | null;
}): string | null {
  const gallery = Array.isArray(row.gallery_urls) ? row.gallery_urls : [];
  return pickBestProductImageUrl(
    row.image_url,
    ...gallery,
    tyshImageUrlFromProduct(row),
    tyshImageUrlFromSlug(row.slug),
  );
}

/** Shown on storefront / search / SEO only when the listing has a real product photo. */
export function productHasAcceptableStorefrontImage(row: {
  slug?: string | null;
  title?: string | null;
  image_url?: string | null;
  gallery_urls?: string[] | null;
  category?: string | null;
  specs?: Record<string, string> | null;
}): boolean {
  const sku = tyshSkuFromProduct(row);
  const gallery = Array.isArray(row.gallery_urls) ? row.gallery_urls : [];
  const tyshPack =
    sku && (TYSH_CLEAN_IMAGE_SKUS.has(sku) || !TYSH_LOW_QUALITY_PACKSHOT_SKUS.has(sku))
      ? tyshPackshotUrl(sku)
      : null;

  const candidates = [row.image_url, ...gallery, tyshPack];
  for (const candidate of candidates) {
    const normalized = normalizeStorageImageUrl(candidate);
    if (!normalized) continue;
    if (isLowQualityTyshPackshotUrl(normalized)) continue;
    if (isBlockedPlaceholderImage(normalized)) continue;
    if (isAcceptableStorefrontImageUrl(normalized)) return true;
  }
  return false;
}

export type StorefrontImageIssue = "ok" | "missing" | "placeholder" | "bad_tysh_crop" | "untrusted_url";

/** Admin diagnostics for enrichment CSV. */
export function storefrontImageIssue(row: {
  slug?: string | null;
  title?: string | null;
  image_url?: string | null;
  gallery_urls?: string[] | null;
  category?: string | null;
  specs?: Record<string, string> | null;
}): StorefrontImageIssue {
  if (productHasAcceptableStorefrontImage(row)) return "ok";
  const sku = tyshSkuFromProduct(row);
  const gallery = Array.isArray(row.gallery_urls) ? row.gallery_urls : [];
  const all = [row.image_url, ...gallery].filter(Boolean) as string[];
  if (!all.length && !sku) return "missing";
  for (const raw of all) {
    const n = normalizeStorageImageUrl(raw);
    if (n && isLowQualityTyshPackshotUrl(n)) return "bad_tysh_crop";
    if (n && isBlockedPlaceholderImage(n)) return "placeholder";
  }
  if (all.some((u) => u?.trim())) return "untrusted_url";
  if (sku && TYSH_LOW_QUALITY_PACKSHOT_SKUS.has(sku)) return "bad_tysh_crop";
  return "missing";
}

function productImageRank(url: string): number {
  if (isBlockedPlaceholderImage(url)) return 5;
  if (url.includes(TYSH_CLEAN_IMAGE_DIR)) return 105;
  if (url.includes("/product-images/tysh/")) {
    return isLowQualityTyshPackshotUrl(url) ? 8 : 100;
  }
  if (url.includes("/product-images/products/")) return 90;
  if (url.includes("supabase.co/storage/v1/object/public/")) return 80;
  if (isAcceptableStorefrontImageUrl(url)) return 85;
  if (url.startsWith("/")) return 60;
  return 20;
}

export function pickBestProductImageUrl(
  ...candidates: Array<string | null | undefined>
): string | null {
  let best: string | null = null;
  let bestRank = -1;
  for (const candidate of candidates) {
    const norm = normalizeStorageImageUrl(candidate);
    if (!norm) continue;
    const rank = productImageRank(norm);
    if (rank > bestRank) {
      bestRank = rank;
      best = norm;
    }
  }
  return best;
}

export function resolveProductImageUrl(
  slug: string | null | undefined,
  imageUrl?: string | null,
  galleryUrls?: string[] | null,
  ...extra: Array<string | null | undefined>
): string | null {
  const gallery = Array.isArray(galleryUrls) ? galleryUrls : [];
  return pickBestProductImageUrl(
    imageUrl,
    ...gallery,
    tyshImageUrlFromSlug(slug),
    ...extra,
  );
}

export function normalizeStorageImageUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null;
  let trimmed = url.trim();
  if (trimmed.includes("wsrv.nl/?url=")) {
    try {
      const wrapped = new URL(trimmed);
      const inner = wrapped.searchParams.get("url");
      if (inner) trimmed = decodeURIComponent(inner);
    } catch {
      /* keep trimmed */
    }
  }
  if (trimmed.startsWith("/") || trimmed.startsWith("data:")) return trimmed;
  if (!trimmed.includes("supabase.co/storage/v1/object/public/")) return trimmed;

  try {
    const u = new URL(trimmed);
    const parts = u.pathname.split("/");
    const file = parts[parts.length - 1] ?? "";
    if (file && !/\.[a-z0-9]{2,5}$/i.test(file) && u.pathname.includes("/product-images/products/")) {
      parts[parts.length - 1] = `${file}.webp`;
      u.pathname = parts.join("/");
      u.search = "";
      return u.toString();
    }
    return stripTransformParams(trimmed);
  } catch {
    return trimmed;
  }
}

export function coalesceProductImageUrl(
  primary: string | null | undefined,
  fallback: string | null | undefined,
): string | null {
  return pickBestProductImageUrl(primary, fallback);
}

/** Open image CDN — converts PNG/JPEG → WebP when Supabase Image Transformation is off. */
const RASTER_CDN = "https://wsrv.nl";

function stripTransformParams(url: string): string {
  try {
    const u = new URL(url);
    ["width", "height", "resize", "quality", "format"].forEach((k) => u.searchParams.delete(k));
    return u.toString();
  } catch {
    return url.split("?")[0];
  }
}

function pathExt(url: string): string {
  try {
    const path = new URL(url).pathname.toLowerCase();
    const m = path.match(/\.([a-z0-9]+)$/);
    return m?.[1] ?? "";
  } catch {
    const m = url.split("?")[0].toLowerCase().match(/\.([a-z0-9]+)$/);
    return m?.[1] ?? "";
  }
}

function isModernRaster(ext: string) {
  return ext === "webp" || ext === "avif";
}

function needsModernProxy(url: string): boolean {
  const ext = pathExt(url);
  if (!ext || ext === "svg" || isModernRaster(ext)) return false;
  return ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "gif" || ext === "bmp";
}

/** Serve legacy PNG/JPEG as sized WebP via wsrv (Supabase Image Transformation not enabled). */
function modernRasterUrl(
  cleanUrl: string,
  width: number,
  height: number,
  quality: number,
  fit: "contain" | "cover",
): string {
  const params = new URLSearchParams({
    url: cleanUrl,
    w: String(width),
    h: String(height),
    fit: fit === "cover" ? "cover" : "contain",
    output: "webp",
    q: String(quality),
    we: "",
  });
  return `${RASTER_CDN}/?${params.toString()}`;
}

function supabaseSizedUrl(
  clean: string,
  width: number,
  height: number,
  quality: number,
  resize: "contain" | "cover",
): string {
  const sep = clean.includes("?") ? "&" : "?";
  return `${clean}${sep}width=${width}&height=${height}&resize=${resize}&quality=${quality}`;
}

export function optimizeProductImageUrl(
  src: string | null | undefined,
  size: ProductImageSize = "card",
): string {
  const normalized = normalizeStorageImageUrl(src);
  if (!normalized) return PRODUCT_IMAGE_PLACEHOLDER;
  const url = normalized;
  if (url.startsWith("/") || url.startsWith("data:")) return url;

  const { w, q, fit, supabaseResize } = SIZE[size];
  const h =
    size === "hero" || size === "banner" ? Math.round(w * 0.5) : Math.round(w * 0.75);

  if (url.includes("images.unsplash.com")) {
    const base = url.split("?")[0];
    return `${base}?w=${w}&h=${h}&q=${q}&auto=format&fm=webp&fit=${fit}`;
  }

  if (url.includes("supabase.co/storage/v1/object/public")) {
    const clean = stripTransformParams(url);
    if (needsModernProxy(clean)) {
      return modernRasterUrl(clean, w, h, q, supabaseResize);
    }
    return supabaseSizedUrl(clean, w, h, q, supabaseResize);
  }

  if (needsModernProxy(url) && /^https?:\/\//i.test(url)) {
    return modernRasterUrl(stripTransformParams(url), w, h, q, "contain");
  }

  return url;
}

/** srcset for responsive product images — smaller files on mobile */
export function productImageSrcSet(
  src: string | null | undefined,
  size: ProductImageSize = "card",
): string | undefined {
  const normalized = normalizeStorageImageUrl(src);
  if (!normalized) return undefined;
  const url = normalized;
  if (url.startsWith("/") || url.startsWith("data:")) return undefined;

  const { w, q, fit, supabaseResize } = SIZE[size];
  const widths = [Math.round(w * 0.67), w, Math.round(w * 1.5)];
  const ratio = size === "hero" || size === "banner" ? 0.5 : 0.75;

  if (url.includes("images.unsplash.com")) {
    const base = url.split("?")[0];
    return widths
      .map((width) => {
        const height = Math.round(width * ratio);
        return `${base}?w=${width}&h=${height}&q=${q}&auto=format&fm=webp&fit=${fit} ${width}w`;
      })
      .join(", ");
  }

  if (url.includes("supabase.co/storage/v1/object/public")) {
    const clean = stripTransformParams(url);
    const proxy = needsModernProxy(clean);
    return widths
      .map((width) => {
        const height = Math.round(width * ratio);
        const href = proxy
          ? modernRasterUrl(clean, width, height, q, supabaseResize)
          : supabaseSizedUrl(clean, width, height, q, supabaseResize);
        return `${href} ${width}w`;
      })
      .join(", ");
  }

  if (needsModernProxy(url) && /^https?:\/\//i.test(url)) {
    const clean = stripTransformParams(url);
    return widths
      .map((width) => {
        const height = Math.round(width * ratio);
        return `${modernRasterUrl(clean, width, height, q, "contain")} ${width}w`;
      })
      .join(", ");
  }

  return undefined;
}

export function productImageSizes(size: ProductImageSize = "card"): string {
  if (size === "thumb") return "96px";
  if (size === "detail" || size === "hero" || size === "banner") {
    return "(max-width: 768px) 100vw, 720px";
  }
  return "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 360px";
}

export function buildProductGalleryImages(
  imageUrl: string | null | undefined,
  galleryUrls?: string[] | null | unknown,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  const add = (u: unknown) => {
    if (typeof u !== "string") return;
    const key = u.trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(key);
  };

  add(normalizeStorageImageUrl(imageUrl));

  let list: unknown[] = [];
  if (Array.isArray(galleryUrls)) {
    list = galleryUrls;
  } else if (typeof galleryUrls === "string") {
    try {
      const parsed = JSON.parse(galleryUrls);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      /* ignore */
    }
  }

  for (const item of list) {
    add(item);
  }

  if (out.length === 1 && typeof out[0] === "string" && out[0].includes("images.unsplash.com")) {
    const base = out[0].split("?")[0];
    const variants = [
      `${base}?w=800&q=82&auto=format&fit=crop`,
      `${base}?w=800&q=82&auto=format&fit=crop&crop=entropy`,
      `${base}?w=800&q=80&auto=format&fit=crop&crop=edges`,
      `${base}?w=800&q=78&auto=format&fit=crop&sat=-20`,
      `${base}?w=800&q=85&auto=format&fit=crop&blur=0`,
    ];
    return variants;
  }

  return out.length ? out : [PRODUCT_IMAGE_PLACEHOLDER];
}
