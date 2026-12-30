/**
 * Daily supplier price synchronizer.
 *
 * Dry-run by default. Pass --apply only from the protected scheduled workflow.
 * Required env for --apply: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 */

const SOURCES = [
  {
    id: "swst",
    host: "swst.pk",
    search: (q) => `https://swst.pk/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "electrobes",
    host: "electrobes.com",
    search: (q) => `https://electrobes.com/?s=${encodeURIComponent(q)}&post_type=product`,
  },
  {
    id: "instock",
    host: "instock.pk",
    search: (q) => `https://instock.pk/?s=${encodeURIComponent(q)}`,
  },
  {
    id: "daraz",
    host: "daraz.pk",
    search: (q) => `https://www.daraz.pk/catalog/?q=${encodeURIComponent(q)}`,
  },
];

const APPLY = process.argv.includes("--apply");
const MAX_PRODUCTS = Number(process.env.PRICE_SYNC_MAX_PRODUCTS || 500);
const USER_AGENT = "SmartZonePriceSync/1.0 (+https://smartzone.pk)";

function tokens(value) {
  return new Set(
    String(value || "")
      .toLowerCase()
      .replace(/&amp;/g, " and ")
      .replace(/[^a-z0-9]+/g, " ")
      .split(/\s+/)
      .filter(
        (token) =>
          token.length > 1 && !["the", "with", "for", "and", "new", "pakistan"].includes(token),
      ),
  );
}

function similarity(a, b) {
  const left = tokens(a);
  const right = tokens(b);
  if (!left.size || !right.size) return 0;
  const overlap = [...left].filter((token) => right.has(token)).length;
  return overlap / Math.max(left.size, right.size);
}

function modelTokens(value) {
  return [...tokens(value)].filter((token) => /\d/.test(token) || /[-_]/.test(token));
}

function isStrongMatch(title, candidateTitle) {
  const score = similarity(title, candidateTitle);
  const leftModels = modelTokens(title);
  const rightModels = new Set(modelTokens(candidateTitle));
  const modelMatch = leftModels.length > 0 && leftModels.every((token) => rightModels.has(token));
  return modelMatch ? score >= 0.35 : score >= 0.65;
}

function parseJsonLd(html) {
  const results = [];
  const scripts =
    html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const script of scripts) {
    const body = script
      .replace(/^.*?>/s, "")
      .replace(/<\/script>.*$/is, "")
      .trim();
    try {
      const value = JSON.parse(body);
      const nodes = Array.isArray(value) ? value : value?.["@graph"] || [value];
      for (const node of nodes) {
        if (
          !node ||
          !String(node["@type"] || "")
            .toLowerCase()
            .includes("product")
        )
          continue;
        const offer = Array.isArray(node.offers) ? node.offers[0] : node.offers;
        const price = Number(String(offer?.price ?? node.price ?? "").replace(/[^0-9.]/g, ""));
        if (!node.name || !(price > 0)) continue;
        const availability = String(offer?.availability || "").toLowerCase();
        if (availability.includes("outofstock") || availability.includes("unavailable")) continue;
        results.push({
          title: String(node.name).replace(/\s+/g, " ").trim(),
          price,
          url: typeof node.url === "string" ? node.url : null,
        });
      }
    } catch {
      // Some stores emit invalid JSON-LD blocks; continue with the valid blocks.
    }
  }
  return results;
}

function decodeHtml(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseCatalogCards(html) {
  const results = [];
  const titlePricePairs =
    html.match(
      /<a[^>]+class=["'][^"']*(?:catalog-title|product-title|product-item__title|product-card__title)[^"']*["'][^>]*>[\s\S]*?<\/a>[\s\S]{0,1800}?(?:Rs\.?|PKR|₨)\s*[\d,]+(?:\.\d{1,2})?/gi,
    ) || [];
  for (const pair of titlePricePairs) {
    const titleMatch = pair.match(/<a[^>]+(?:title=["']([^"']+)|>([\s\S]*?)<\/a>)/i);
    const priceMatch = pair.match(/(?:Rs\.?|PKR|₨)\s*([\d,]+(?:\.\d{1,2})?)/i);
    const urlMatch = pair.match(/href=["']([^"']*\/(?:products|product)[^"']*)["']/i);
    const title = decodeHtml(titleMatch?.[1] || titleMatch?.[2]);
    const price = Number(String(priceMatch?.[1] || "").replace(/,/g, ""));
    if (title && price > 0) results.push({ title, price, url: urlMatch?.[1] || null });
  }
  if (results.length) return results;

  const cards =
    html.match(
      /<(?:article|li|div)\b[^>]*(?:product|catalog)[^>]*>[\s\S]{0,9000}?<\/(?:article|li|div)>/gi,
    ) || [];
  for (const card of cards) {
    const titleMatch = card.match(
      /class=["'][^"']*(?:catalog-title|product-title|product-item__title|product-card__title)[^"']*["'][^>]*(?:title=["']([^"']+)|>([\s\S]*?)<\/a>)/i,
    );
    const priceMatch = card.match(/(?:Rs\.?|PKR|₨)\s*([\d,]+(?:\.\d{1,2})?)/i);
    const urlMatch = card.match(/href=["']([^"']*\/(?:products|product)[^"']*)["']/i);
    const title = decodeHtml(titleMatch?.[1] || titleMatch?.[2]);
    const price = Number(String(priceMatch?.[1] || "").replace(/,/g, ""));
    if (title && price > 0) results.push({ title, price, url: urlMatch?.[1] || null });
  }
  return results;
}

async function fetchCandidates(source, title) {
  const url = source.search(title);
  const response = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
    headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml" },
  });
  if (!response.ok) throw new Error(`${source.id} search returned ${response.status}`);
  const html = await response.text();
  const structured = parseJsonLd(html);
  const candidates = structured.length ? structured : parseCatalogCards(html);
  return candidates.map((candidate) => ({
    ...candidate,
    source: source.id,
    url:
      candidate.url && candidate.url.startsWith("http")
        ? candidate.url
        : candidate.url
          ? new URL(candidate.url, url).href
          : null,
    search_url: url,
  }));
}

function sellingPrice(sourcePrice) {
  const markup = sourcePrice < 3000 ? 1.3 : 1.2;
  return Math.round((sourcePrice * markup) / 10) * 10;
}

async function supabase(path, options = {}) {
  const response = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  if (!response.ok) throw new Error(`Supabase ${response.status}: ${await response.text()}`);
  return response.status === 204 ? null : response.json();
}

if (APPLY && (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required with --apply");
}

const products = APPLY
  ? await supabase(
      "products?select=id,title,price_pkr,market_refs,stock&stock=gt.0&order=title.asc",
    )
  : JSON.parse(process.env.PRICE_SYNC_PRODUCTS_JSON || "[]");

if (!Array.isArray(products) || products.length === 0) {
  throw new Error("No products supplied. Use --apply or PRICE_SYNC_PRODUCTS_JSON for a dry-run.");
}

const summary = { checked: 0, matched: 0, updated: 0, skipped: 0, errors: [] };
for (const product of products.slice(0, MAX_PRODUCTS)) {
  summary.checked += 1;
  let best = null;
  for (const source of SOURCES) {
    try {
      const candidates = await fetchCandidates(source, product.title);
      for (const candidate of candidates) {
        if (!isStrongMatch(product.title, candidate.title)) continue;
        const score = similarity(product.title, candidate.title);
        if (!best || score > best.score) best = { ...candidate, score };
      }
    } catch (error) {
      summary.errors.push({
        product: product.title,
        source: source.id,
        error: String(error.message || error),
      });
    }
  }

  if (!best) {
    summary.skipped += 1;
    continue;
  }

  const newPrice = sellingPrice(best.price);
  summary.matched += 1;
  const previousRefs =
    product.market_refs && typeof product.market_refs === "object" ? product.market_refs : {};
  const marketRefs = {
    ...previousRefs,
    supplier_source: best.source,
    supplier_url: best.url || best.search_url,
    supplier_title: best.title,
    supplier_price_pkr: best.price,
    supplier_markup_pct: best.price < 3000 ? 30 : 20,
    supplier_checked_at: new Date().toISOString(),
  };

  console.log(
    JSON.stringify({
      title: product.title,
      source: best.source,
      source_price: best.price,
      new_price: newPrice,
      score: best.score,
    }),
  );
  if (APPLY && Number(product.price_pkr) !== newPrice) {
    await supabase(`products?id=eq.${encodeURIComponent(product.id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ price_pkr: newPrice, market_refs: marketRefs }),
    });
    summary.updated += 1;
  }
}

console.log(JSON.stringify({ ...summary, mode: APPLY ? "apply" : "dry-run" }, null, 2));
