import { parseBomBytes, parseBomCsv } from "@/lib/bom-parse";
import {
  getLcscApiStatus,
  searchLcscByMpn,
  unitPriceForQty,
  type LcscSearchResult,
} from "@/lib/lcsc-api";

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/** POST /api/lcsc-match — BOM CSV text or file → LCSC rows (live when creds set). */
export async function handleLcscMatch(request: Request): Promise<Response> {
  if (request.method !== "POST") return json(405, { ok: false, error: "Method not allowed" });

  const status = await getLcscApiStatus();
  let parsed;

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (file instanceof File) {
      parsed = await parseBomBytes(await file.arrayBuffer(), file.name);
    } else {
      const bomText = String(form.get("bom") ?? "");
      if (!bomText.trim()) return json(400, { ok: false, error: "BOM content required" });
      parsed = parseBomCsv(bomText);
    }
  } else {
    const body = (await request.json()) as { bom?: string };
    const bomText = String(body.bom ?? "");
    if (!bomText.trim()) return json(400, { ok: false, error: "BOM content required" });
    parsed = parseBomCsv(bomText);
  }
  const matches: Array<{ row: (typeof parsed.rows)[0]; lcsc: LcscSearchResult | null }> = [];

  // Do-not-place lines are not bought or priced.
  for (const row of parsed.rows.filter((r) => !r.dnp).slice(0, 80)) {
    let lcsc: LcscSearchResult | null = null;
    if (status.configured && row.mpn) {
      lcsc = await searchLcscByMpn(row.mpn);
    } else if (status.configured && row.value) {
      lcsc = await searchLcscByMpn(row.value);
    }
    matches.push({ row, lcsc });
  }

  const priced = matches.map(({ row, lcsc }) => {
    const product = lcsc?.products[0];
    const unitUsd = product ? unitPriceForQty(product, row.qty) : 0;
    return {
      designator: row.designator,
      qty: row.qty,
      mpn: row.mpn,
      description: row.description,
      footprint: row.footprint,
      status: lcsc?.status ?? "manual_review",
      lcscPart: product?.productCode ?? null,
      unitPriceUsd: unitUsd,
      totalUsd: Math.round(unitUsd * row.qty * 10000) / 10000,
      stock: product?.stock ?? null,
    };
  });

  return json(200, {
    ok: true,
    lcscConfigured: status.configured,
    hint: status.hint,
    lcscCustomerId: status.customerId,
    lcscApplyUrl: status.applyUrl,
    warnings: parsed.warnings,
    mapping: parsed.mapping,
    lines: priced,
    lineCount: parsed.rows.length,
  });
}
