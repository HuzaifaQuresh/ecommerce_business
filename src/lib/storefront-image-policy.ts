/**
 * Storefront image policy — real product photos only (no Unsplash placeholders or catalogue crops).
 */

/** Competitor / supplier CDNs you explicitly trust for hotlinking until mirrored to Supabase. */
export const TRUSTED_PRODUCT_IMAGE_HOSTS = [
  "sperknmkbyrbmebipnfq.supabase.co",
  "smartzone.pk",
  "www.smartzone.pk",
  "alibaba.com",
  "www.alibaba.com",
  "alicdn.com",
  "sc01.alicdn.com",
  "tuya.com",
  "images.tuyacn.com",
  "images.tuyaus.com",
  "daraz.pk",
  "www.daraz.pk",
  "alfatah.com.pk",
  "www.alfatah.com.pk",
  "homeshopping.pk",
  "www.homeshopping.pk",
  "ishopping.pk",
  "www.ishopping.pk",
  "clickitech.pk",
  "www.clickitech.pk",
  "pakronics.com",
  "www.pakronics.com",
  "robokits.co",
  "www.robokits.co",
  "robocraft.pk",
  "www.robocraft.pk",
] as const;

const BLOCKED_IMAGE_HOSTS = ["images.unsplash.com", "plus.unsplash.com", "source.unsplash.com"];

export function isBlockedPlaceholderImage(url: string): boolean {
  const lower = url.toLowerCase();
  return BLOCKED_IMAGE_HOSTS.some((h) => lower.includes(h));
}

export function isTrustedProductImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  return TRUSTED_PRODUCT_IMAGE_HOSTS.some((allowed) => {
    const a = allowed.replace(/^www\./, "");
    return host === a || host.endsWith(`.${a}`);
  });
}

/** HTTPS product image suitable for listing (vendor, own storage, or trusted domains). */
export function isAcceptableStorefrontImageUrl(url: string | null | undefined): boolean {
  if (!url?.trim()) return false;
  const trimmed = url.trim();
  if (trimmed === "/placeholder-product.svg" || trimmed.startsWith("/placeholder")) return false;
  if (isBlockedPlaceholderImage(trimmed)) return false;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed.length > 1;
  }

  try {
    const u = new URL(trimmed.startsWith("//") ? `https:${trimmed}` : trimmed);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    if (u.protocol === "http:") return false;

    if (u.hostname.includes("supabase.co") && u.pathname.includes("/storage/v1/object/public/")) {
      return true;
    }

    if (isTrustedProductImageHost(u.hostname)) return true;

    // Other HTTPS URLs: allow if clearly an image path (import / competitor CDN)
    const path = u.pathname.toLowerCase();
    if (/\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(path)) return true;
    if (path.includes("/product") || path.includes("/upload") || path.includes("/media")) return true;

    return false;
  } catch {
    return false;
  }
}
