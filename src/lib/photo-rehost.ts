/**
 * Helpers for copying product photos that are hosted on other websites (Daraz, digilog.pk, …)
 * into our own public "product-images" storage bucket, so they cannot disappear or be blocked.
 */

export const REHOST_BUCKET = "product-images";
export const REHOST_MAX_BYTES = 8 * 1024 * 1024;

const OWN_HOST_RE = /(^|\.)supabase\.co$|(^|\.)smartzone\.pk$/i;

/** Photo URL that lives on someone else's website (not our storage, not our site). */
export function isExternalPhoto(url: unknown): url is string {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url.trim())) return false;
  try {
    return !OWN_HOST_RE.test(new URL(url.trim()).hostname);
  } catch {
    return false;
  }
}

/** Block addresses that point inside a network (only public websites may be downloaded). */
export function isSafePublicUrl(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) return false; // raw IPs
  return host.includes(".");
}

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

export function extForImageType(contentType: string): string | null {
  const type = contentType.split(";")[0].trim().toLowerCase();
  return EXT_BY_TYPE[type] ?? null;
}

/** Stable storage path: same source URL → same file (re-running never duplicates). */
export async function rehostPath(slug: string, sourceUrl: string, ext: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sourceUrl));
  const hash = [...new Uint8Array(digest)]
    .slice(0, 6)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const safeSlug =
    slug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "product";
  return `products/rehosted/${safeSlug}-${hash}.${ext}`;
}

/** Every external photo of a product (main photo first), without duplicates. */
export function externalPhotosOf(row: {
  image_url?: string | null;
  gallery_urls?: string[] | null;
}): string[] {
  const all = [row.image_url, ...(row.gallery_urls ?? [])].filter(isExternalPhoto);
  return [...new Set(all.map((u) => u.trim()))];
}

/** Fetch a photo, re-checking every redirect hop so a redirect cannot reach an internal address. */
export async function fetchPublicPhoto(start: string): Promise<Response> {
  let url = start;
  for (let hop = 0; hop < 4; hop++) {
    if (!isSafePublicUrl(url)) throw new Error("not a public web address");
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; SmartZonePhotoCopy/1.0)" },
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });
    const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!next) return res;
    url = new URL(next, url).toString();
  }
  throw new Error("too many redirects");
}
