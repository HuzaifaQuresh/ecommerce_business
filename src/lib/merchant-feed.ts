/**
 * Google Merchant Center product feed (RSS 2.0 + g: namespace), served at /google-shopping.xml.
 * Lists only products customers can buy right now: on the shop, in stock, with a price and photo.
 * Owner adds the feed URL once in Merchant Center → Products → Feeds (scheduled fetch).
 */

export type FeedProduct = {
  id: string;
  slug: string;
  title: string;
  price_pkr: number;
  image_url?: string | null;
  manufacturer?: string | null;
  category?: string | null;
  availability?: string | null;
  stock?: number | null;
};

function xml(value: string): string {
  // Drop control characters (not allowed in XML) except tab, newline and carriage return.
  return [...value]
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 || code === 9 || code === 10 || code === 13;
    })
    .join("")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function absolute(url: string, origin: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${origin}${url.startsWith("/") ? "" : "/"}${url}`;
}

/** Can this product go into the feed? */
export function isFeedEligible(p: FeedProduct): boolean {
  const price = Math.round(Number(p.price_pkr) || 0);
  return (
    Boolean(p.slug?.trim() && p.title?.trim() && p.image_url?.trim()) &&
    price > 0 &&
    (p.availability || "in_stock") === "in_stock" &&
    Number(p.stock) > 0
  );
}

export function buildMerchantFeedXml(
  products: FeedProduct[],
  origin: string,
  label: (category: string) => string = (c) => c,
): string {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const p of products) {
    if (!isFeedEligible(p) || seen.has(p.slug)) continue;
    seen.add(p.slug);
    const category = label(p.category || "Smart Home");
    const brand = (p.manufacturer || "").trim() || "SmartZone";
    const description = `${p.title} — ${category}. Genuine product from SmartZone with delivery across Pakistan, cash on delivery and setup help.`;
    items.push(
      [
        "    <item>",
        `      <g:id>${xml(p.slug)}</g:id>`,
        `      <g:title>${xml(p.title.slice(0, 150))}</g:title>`,
        `      <g:description>${xml(description.slice(0, 5000))}</g:description>`,
        `      <g:link>${xml(`${origin}/products/${encodeURIComponent(p.slug)}`)}</g:link>`,
        `      <g:image_link>${xml(absolute(p.image_url!.trim(), origin))}</g:image_link>`,
        `      <g:availability>in_stock</g:availability>`,
        `      <g:price>${Math.round(Number(p.price_pkr))} PKR</g:price>`,
        `      <g:brand>${xml(brand)}</g:brand>`,
        `      <g:condition>new</g:condition>`,
        `      <g:identifier_exists>no</g:identifier_exists>`,
        `      <g:product_type>${xml(category)}</g:product_type>`,
        "    </item>",
      ].join("\n"),
    );
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>SmartZone</title>
    <link>${xml(origin)}</link>
    <description>SmartZone smart home products</description>
${items.join("\n")}
  </channel>
</rss>
`;
}
