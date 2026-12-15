import { fetchProducts } from "@/api/products";
import { STORE_NAV, storeNavLabel } from "@/lib/categories";
import { buildMerchantFeedXml } from "@/lib/merchant-feed";
import { SITE_ORIGIN, absoluteUrl, buildSitemapXml, robotsTxt, type SitemapEntry } from "@/lib/seo";
import { llmsFullTxt, llmsTxt } from "@/lib/geo-aeo";

function xmlResponse(body: string, cacheSeconds = 3600): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": `public, max-age=${cacheSeconds}`,
    },
  });
}

function textResponse(body: string, contentType: string, cacheSeconds = 86400): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": contentType,
      "cache-control": `public, max-age=${cacheSeconds}`,
    },
  });
}

export function tryServeSeoDocument(request: Request): Response | null {
  const { pathname } = new URL(request.url);
  if (pathname === "/robots.txt" || pathname === "/robots.txt/") {
    return textResponse(robotsTxt(), "text/plain; charset=utf-8");
  }
  if (
    pathname === "/llms.txt" ||
    pathname === "/llms.txt/" ||
    pathname === "/ai.txt" ||
    pathname === "/.well-known/llms.txt"
  ) {
    return textResponse(llmsTxt(), "text/plain; charset=utf-8", 3600);
  }
  if (pathname === "/llms-full.txt" || pathname === "/llms-full.txt/") {
    return textResponse(llmsFullTxt(), "text/plain; charset=utf-8", 3600);
  }
  if (pathname === "/sitemap.xml") {
    return null; // async path — handled by serveSitemap
  }
  // Prefer built static icons from /public (favicon.ico, apple-touch-icon.png).
  // Only keep SVG fallback redirect for legacy apple-touch-icon.svg requests.
  if (pathname === "/apple-touch-icon.svg" || pathname === "/apple-touch-icon.svg/") {
    return new Response(null, {
      status: 302,
      headers: {
        Location: "/apple-touch-icon.png",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }
  return null;
}

/** Google Merchant Center feed — products customers can buy right now. */
export async function serveMerchantFeed(): Promise<Response> {
  try {
    const products = await fetchProducts();
    return xmlResponse(buildMerchantFeedXml(products, SITE_ORIGIN, storeNavLabel), 3600);
  } catch (err) {
    console.error("[seo] merchant feed failed", err);
    return new Response("Feed temporarily unavailable", { status: 503 });
  }
}

export async function serveSitemap(): Promise<Response> {
  const today = new Date().toISOString().slice(0, 10);
  const entries: SitemapEntry[] = [
    { loc: absoluteUrl("/"), lastmod: today, changefreq: "daily", priority: 1 },
    { loc: absoluteUrl("/products"), lastmod: today, changefreq: "daily", priority: 0.9 },
    {
      loc: absoluteUrl("/iot-solutions"),
      lastmod: today,
      changefreq: "weekly",
      priority: 0.9,
    },
    {
      loc: absoluteUrl("/pcb"),
      lastmod: today,
      changefreq: "weekly",
      priority: 0.9,
    },
    {
      loc: absoluteUrl("/iot-sensors"),
      lastmod: today,
      changefreq: "weekly",
      priority: 0.95,
    },
    {
      loc: absoluteUrl("/smart-home"),
      lastmod: today,
      changefreq: "weekly",
      priority: 0.95,
    },
    {
      loc: absoluteUrl("/zigbee-sensors"),
      lastmod: today,
      changefreq: "weekly",
      priority: 0.95,
    },
    {
      loc: absoluteUrl("/wifi-sensors"),
      lastmod: today,
      changefreq: "weekly",
      priority: 0.95,
    },
    {
      loc: absoluteUrl("/mqtt-sensors"),
      lastmod: today,
      changefreq: "weekly",
      priority: 0.95,
    },
    {
      loc: absoluteUrl("/tuya-sensors"),
      lastmod: today,
      changefreq: "weekly",
      priority: 0.95,
    },
    {
      loc: absoluteUrl("/iot-devices"),
      lastmod: today,
      changefreq: "weekly",
      priority: 0.95,
    },
    {
      loc: absoluteUrl("/automations"),
      lastmod: today,
      changefreq: "weekly",
      priority: 0.95,
    },
  ];

  for (const category of STORE_NAV.flatMap((g) => [g.name, ...g.children])) {
    const qs = new URLSearchParams({ category });
    entries.push({
      loc: `${SITE_ORIGIN}/products?${qs.toString()}`,
      lastmod: today,
      changefreq: "weekly",
      priority: 0.7,
    });
  }

  try {
    const products = await fetchProducts();
    const seen = new Set<string>();
    for (const product of products) {
      const slug = (product.slug || "").trim();
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      entries.push({
        loc: absoluteUrl(`/products/${encodeURIComponent(slug)}`),
        lastmod: today,
        changefreq: "weekly",
        priority: 0.6,
      });
    }
  } catch (err) {
    console.error("[seo] sitemap product list failed", err);
  }

  return xmlResponse(buildSitemapXml(entries), 3600);
}
