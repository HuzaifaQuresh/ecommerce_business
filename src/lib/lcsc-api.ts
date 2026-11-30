/**
 * LCSC Agent Open API — signed requests (https://www.lcsc.com/docs/index.html).
 * Credentials stay server-side only.
 */

import { LCSC_AGENT_APPLY_URL, LCSC_CUSTOMER_ID } from "@/lib/lcsc-application";

export type LcscMatchStatus =
  | "exact"
  | "alternative"
  | "multiple"
  | "not_found"
  | "out_of_stock"
  | "manual_review";

export type LcscProduct = {
  productCode: string;
  mpn: string;
  manufacturer: string;
  description: string;
  package: string;
  stock: number;
  unitPriceUsd: number;
  priceBreaks: Array<{ qty: number; priceUsd: number }>;
  imageUrl: string | null;
  datasheetUrl: string | null;
};

export type LcscSearchResult = {
  status: LcscMatchStatus;
  query: string;
  products: LcscProduct[];
};

type LcscCreds = { key: string; secret: string; baseUrl: string };

async function lcscEnv(): Promise<LcscCreds | null> {
  let key = process.env.LCSC_API_KEY?.trim() ?? "";
  let secret = process.env.LCSC_API_SECRET?.trim() ?? "";
  let baseUrl = (process.env.LCSC_API_BASE_URL ?? "https://ips.lcsc.com").replace(/\/$/, "");

  try {
    const { env } = await import("cloudflare:workers");
    const w = env as { LCSC_API_KEY?: string; LCSC_API_SECRET?: string; LCSC_API_BASE_URL?: string };
    if (w.LCSC_API_KEY) key = w.LCSC_API_KEY.trim();
    if (w.LCSC_API_SECRET) secret = w.LCSC_API_SECRET.trim();
    if (w.LCSC_API_BASE_URL) baseUrl = w.LCSC_API_BASE_URL.trim().replace(/\/$/, "");
  } catch {
    /* local */
  }

  if (!key || !secret) return null;
  return { key, secret, baseUrl };
}

function randomNonce16(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < 16; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function sha1Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function signedParams(creds: LcscCreds): Promise<Record<string, string>> {
  const nonce = randomNonce16();
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signInput = `key=${creds.key}&nonce=${nonce}&secret=${creds.secret}&timestamp=${timestamp}`;
  const signature = await sha1Hex(signInput);
  return { key: creds.key, nonce, timestamp, signature };
}

export async function getLcscApiStatus(): Promise<{
  configured: boolean;
  hint: string;
  customerId: string;
  applyUrl: string;
}> {
  const creds = await lcscEnv();
  if (!creds) {
    return {
      configured: false,
      customerId: LCSC_CUSTOMER_ID,
      applyUrl: LCSC_AGENT_APPLY_URL,
      hint: `API application submitted (Customer ID ${LCSC_CUSTOMER_ID}, under LCSC review). BOM is parsed now; live prices after Worker secrets LCSC_API_KEY + LCSC_API_SECRET.`,
    };
  }
  return {
    configured: true,
    customerId: LCSC_CUSTOMER_ID,
    applyUrl: LCSC_AGENT_APPLY_URL,
    hint: "LCSC credentials present — live BOM pricing enabled.",
  };
}

async function lcscGet(path: string, query: Record<string, string>): Promise<unknown | null> {
  const creds = await lcscEnv();
  if (!creds) return null;

  const url = new URL(`${creds.baseUrl}${path}`);
  const auth = await signedParams(creds);
  for (const [k, v] of Object.entries({ ...auth, ...query })) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: { accept: "application/json" },
  });
  if (!res.ok) {
    console.warn("LCSC GET failed", path, res.status);
    return null;
  }
  const data = (await res.json()) as { success?: boolean; code?: number; message?: string };
  if (data && typeof data === "object" && data.success === false) {
    console.warn("LCSC API error", path, data.code, data.message);
    return null;
  }
  return data;
}

function mapProductRow(row: Record<string, unknown>, fallbackMpn: string): LcscProduct {
  const breaks = Array.isArray(row.priceList)
    ? (row.priceList as Array<{ ladder?: number; quantity?: number; productPrice?: number; price?: number }>).map(
        (p) => ({
          qty: Number(p.ladder ?? p.quantity) || 1,
          priceUsd: Number(p.productPrice ?? p.price) || 0,
        }),
      )
    : [];
  const unitPriceUsd = breaks[0]?.priceUsd ?? Number(row.productPrice ?? row.price) ?? 0;
  return {
    productCode: String(row.productCode ?? row.number ?? row.c_id ?? ""),
    mpn: String(row.manufacturerPart ?? row.productModel ?? row.mpn ?? fallbackMpn),
    manufacturer: String(row.manufacturer ?? row.brandNameEn ?? ""),
    description: String(row.productIntroEn ?? row.productName ?? row.description ?? ""),
    package: String(row.package ?? row.standard ?? row.encapStandard ?? ""),
    stock: Number(row.stock ?? row.stockNumber) || 0,
    unitPriceUsd,
    priceBreaks: breaks,
    imageUrl:
      typeof row.productImageUrlBig === "string"
        ? row.productImageUrlBig
        : typeof row.imageUrl === "string"
          ? row.imageUrl
          : null,
    datasheetUrl: typeof row.pdfUrl === "string" ? row.pdfUrl : null,
  };
}

function parseSearchList(data: unknown, mpn: string): LcscProduct[] {
  if (!data || typeof data !== "object") return [];
  const root = data as Record<string, unknown>;
  const result = root.result;
  if (Array.isArray(result)) {
    return result.slice(0, 10).map((item) => mapProductRow(item as Record<string, unknown>, mpn));
  }
  if (result && typeof result === "object") {
    const r = result as Record<string, unknown>;
    const list = r.list ?? r.productList ?? r.records;
    if (Array.isArray(list)) {
      return list.slice(0, 10).map((item) => mapProductRow(item as Record<string, unknown>, mpn));
    }
  }
  return [];
}

/** Search by manufacturer part number (exact-first). */
export async function searchLcscByMpn(mpn: string): Promise<LcscSearchResult | null> {
  const creds = await lcscEnv();
  if (!creds || !mpn.trim()) return null;

  const attempts: Array<{ path: string; query: Record<string, string> }> = [
    {
      path: "/rest/wmsc2agent/product/search",
      query: {
        keyword: mpn.trim(),
        currency: "USD",
        language: "EN",
        returnInformation: "All",
        inStockOnly: "False",
        limit: "20",
        offset: "0",
      },
    },
    {
      path: "/rest/wmsc2agent/product/list",
      query: {
        keyword: mpn.trim(),
        match_type: "exact",
        currency: "USD",
        page_size: "20",
        current_page: "1",
      },
    },
  ];

  let products: LcscProduct[] = [];
  for (const { path, query } of attempts) {
    const data = await lcscGet(path, query);
    products = parseSearchList(data, mpn);
    if (products.length) break;
  }

  const fallbackBase = creds.baseUrl.includes("ips.lcsc.com") ? "https://wmsc.lcsc.com" : "https://ips.lcsc.com";
  if (!products.length && fallbackBase !== creds.baseUrl) {
    const altCreds = { ...creds, baseUrl: fallbackBase };
    const auth = await signedParams(altCreds);
    for (const { path, query } of attempts.slice(0, 1)) {
      const url = new URL(`${altCreds.baseUrl}${path}`);
      for (const [k, v] of Object.entries({ ...auth, ...query })) url.searchParams.set(k, v);
      const res = await fetch(url.toString(), { method: "GET", headers: { accept: "application/json" } });
      if (!res.ok) continue;
      const data = await res.json();
      products = parseSearchList(data, mpn);
      if (products.length) break;
    }
  }

  if (!products.length) {
    return { status: "not_found", query: mpn, products: [] };
  }

  const exact = products.filter((p) => p.mpn.toLowerCase() === mpn.trim().toLowerCase());
  const pool = exact.length ? exact : products;
  let status: LcscMatchStatus = "not_found";
  if (exact.length === 1) status = exact[0].stock > 0 ? "exact" : "out_of_stock";
  else if (exact.length > 1) status = "multiple";
  else if (products.length === 1) status = "alternative";
  else if (products.length > 1) status = "multiple";

  return { status, query: mpn, products: pool };
}

export function unitPriceForQty(product: LcscProduct, qty: number): number {
  if (!product.priceBreaks.length) return product.unitPriceUsd;
  let best = product.priceBreaks[0].priceUsd;
  for (const tier of product.priceBreaks) {
    if (qty >= tier.qty) best = tier.priceUsd;
  }
  return best;
}