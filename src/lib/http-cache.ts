import { SECURITY_HEADERS } from "@/lib/canonical";
import { SITE_ORIGIN } from "@/lib/seo";

/**
 * Public HTML: browser always revalidates; CDN keeps a short TTL only.
 * Long SWR was serving stale shells after deploy → "This page didn't load" (missing chunks).
 */
const HTML_PUBLIC = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  /**
   * Short edge TTL: admin edits (products, prices, page banners) must show on the
   * live site within ~30s. The old 120s + 600s SWR kept serving the pre-save page
   * for up to 12 minutes, so saves looked like they "did not update".
   */
  "CDN-Cache-Control": "public, max-age=20, stale-while-revalidate=10",
  "Cloudflare-CDN-Cache-Control": "public, max-age=20, stale-while-revalidate=10",
} as const;

const STATIC_PUBLIC = {
  "Cache-Control": "public, max-age=604800, stale-while-revalidate=2592000",
  "CDN-Cache-Control": "public, max-age=604800, stale-while-revalidate=2592000",
  "Cloudflare-CDN-Cache-Control": "public, max-age=604800, stale-while-revalidate=2592000",
} as const;

const HTML_PRIVATE = {
  "Cache-Control": "private, no-cache, must-revalidate",
  "CDN-Cache-Control": "no-store",
  "Cloudflare-CDN-Cache-Control": "no-store",
} as const;

const ASSET_IMMUTABLE = {
  "Cache-Control": "public, max-age=31536000, immutable",
  "CDN-Cache-Control": "public, max-age=31536000, immutable",
  "Cloudflare-CDN-Cache-Control": "public, max-age=31536000, immutable",
} as const;

/** Never cache missing hashed assets — a brief deploy race was poisoning CDN with HTML 404s. */
const ASSET_MISS = {
  "Cache-Control": "no-store",
  "CDN-Cache-Control": "no-store",
  "Cloudflare-CDN-Cache-Control": "no-store",
} as const;

const PRIVATE_HTML_PREFIXES = [
  "/admin",
  "/account",
  "/auth",
  "/vendor",
  "/checkout",
  "/cart",
  "/setup",
];

function isHashedAssetPath(pathname: string) {
  return (
    pathname.startsWith("/assets/") ||
    /\/[^/]+\.[a-f0-9]{8,}\.(js|css|woff2?|png|svg|webp|avif|jpg|jpeg)$/i.test(pathname)
  );
}

function isPrivateHtmlPath(pathname: string) {
  return PRIVATE_HTML_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

function setHeaders(response: Response, patch: Record<string, string>) {
  try {
    for (const [key, value] of Object.entries(patch)) {
      response.headers.set(key, value);
    }
    return response;
  } catch {
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(patch)) {
      headers.set(key, value);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
}

function withSecurity(response: Response): Response {
  return setHeaders(response, SECURITY_HEADERS);
}

function withCanonicalHint(request: Request, response: Response): Response {
  try {
    const url = new URL(request.url);
    if (url.hostname !== "smartzone.pk" && url.hostname !== "www.smartzone.pk") {
      return response;
    }
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : "/";
    const canonical = path === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`;
    const existing = response.headers.get("Link") || "";
    if (existing.includes('rel="canonical"')) return response;
    const link = `<${canonical}>; rel="canonical"`;
    return setHeaders(response, {
      Link: existing ? `${existing}, ${link}` : link,
    });
  } catch {
    return response;
  }
}

/**
 * HTML: short CDN SWR on public pages (TTFB/FCP).
 * Private/app shells stay no-store. Hashed assets stay immutable.
 */
export function applyHttpCachePolicy(request: Request, response: Response): Response {
  if (!request || !response) return response;
  const pathname = new URL(request.url).pathname;
  const contentType = response.headers.get("content-type") ?? "";

  // Never let the CDN keep an error page: one transient 5xx was served from the
  // edge cache to every visitor for minutes ("This page didn't load").
  if (response.status >= 500) {
    return withSecurity(setHeaders(response, ASSET_MISS));
  }

  if (
    pathname === "/favicon.ico" ||
    pathname === "/favicon.svg" ||
    pathname === "/favicon-16x16.png" ||
    pathname === "/favicon-32x32.png" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/apple-touch-icon.svg" ||
    pathname === "/icon-192.png" ||
    pathname === "/icon-512.png" ||
    pathname === "/smartzone-logo.png" ||
    pathname === "/smartzone-logo.svg" ||
    pathname === "/og-image.svg" ||
    pathname === "/placeholder-product.svg"
  ) {
    return withSecurity(setHeaders(response, STATIC_PUBLIC));
  }

  if (
    pathname.startsWith("/banners/") ||
    pathname.startsWith("/brand/") ||
    pathname.startsWith("/product-images/")
  ) {
    return withSecurity(setHeaders(response, STATIC_PUBLIC));
  }

  // Hashed /assets/* must never pick up HTML public-cache rules (even on 404 shells).
  if (isHashedAssetPath(pathname)) {
    if (response.status >= 400) {
      return withSecurity(setHeaders(response, ASSET_MISS));
    }
    return withSecurity(setHeaders(response, ASSET_IMMUTABLE));
  }

  // Inbox and other server functions were cached at the edge, so new mail
  // stayed invisible until that cached list expired.
  if (pathname.startsWith("/_serverFn")) {
    return withSecurity(setHeaders(response, HTML_PRIVATE));
  }

  if (!contentType.includes("text/html")) {
    return withSecurity(response);
  }

  const policy = isPrivateHtmlPath(pathname) ? HTML_PRIVATE : HTML_PUBLIC;
  return withSecurity(withCanonicalHint(request, setHeaders(response, policy)));
}
