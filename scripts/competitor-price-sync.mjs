/**
 * Allowlisted competitor OpenGraph price hints (manual approval — does not auto-update DB).
 * Usage: node scripts/competitor-price-sync.mjs --url https://www.daraz.pk/...
 *
 * Configure COMPETITOR_ALLOWLIST=daraz.pk,homeshopping.pk in env.
 */
const allowlist = (process.env.COMPETITOR_ALLOWLIST || "daraz.pk,homeshopping.pk,ishopping.pk")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

const urlArg = process.argv.find((a) => a.startsWith("http")) || process.argv[process.argv.indexOf("--url") + 1];
if (!urlArg) {
  console.error("Usage: node scripts/competitor-price-sync.mjs --url <product-page>");
  process.exit(1);
}

let host;
try {
  host = new URL(urlArg).hostname.toLowerCase().replace(/^www\./, "");
} catch {
  console.error("Invalid URL");
  process.exit(1);
}

if (!allowlist.some((a) => host === a || host.endsWith(`.${a}`))) {
  console.error("Host not on COMPETITOR_ALLOWLIST:", host);
  process.exit(1);
}

const res = await fetch(urlArg, {
  headers: { "User-Agent": "SmartZoneCatalogBot/1.0 (+https://smartzone.pk)" },
});
const html = await res.text();

const ogPrice =
  html.match(/property=["']product:price:amount["']\s+content=["']([^"']+)/i)?.[1] ||
  html.match(/property=["']og:price:amount["']\s+content=["']([^"']+)/i)?.[1];

const ogTitle = html.match(/property=["']og:title["']\s+content=["']([^"']+)/i)?.[1];

console.log(
  JSON.stringify(
    {
      url: urlArg,
      title: ogTitle || null,
      suggested_price_pkr: ogPrice ? Number(ogPrice) : null,
      checked_at: new Date().toISOString(),
      note: "Import this into products.market_refs — do not auto-write without admin review.",
    },
    null,
    2,
  ),
);
