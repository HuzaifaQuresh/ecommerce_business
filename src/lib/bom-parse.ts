/**
 * BOM spreadsheet extraction (CSV / future XLSX). Column auto-map + manual override support.
 */

export type BomRow = {
  designator: string;
  qty: number;
  mpn: string;
  manufacturer: string;
  description: string;
  footprint: string;
  value: string;
  raw: Record<string, string>;
};

export type BomParseResult = {
  rows: BomRow[];
  headers: string[];
  mapping: Record<string, string>;
  warnings: string[];
};

const HEADER_ALIASES: Record<keyof Omit<BomRow, "raw" | "qty">, string[]> = {
  designator: ["designator", "reference", "ref", "refdes", "refs", "part ref"],
  mpn: ["mpn", "manufacturer part number", "part number", "mfr part", "part no", "pn"],
  manufacturer: ["manufacturer", "mfr", "brand", "vendor"],
  description: ["description", "desc", "part description", "comment"],
  footprint: ["footprint", "package", "pkg", "case"],
  value: ["value", "val", "component value"],
};

function normHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[_\s]+/g, " ");
}

function detectMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const normalized = headers.map(normHeader);

  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    const idx = normalized.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));
    if (idx >= 0) mapping[field] = headers[idx];
  }

  const qtyIdx = normalized.findIndex((h) => /^qty$|^quantity$|^count$/.test(h));
  if (qtyIdx >= 0) mapping.qty = headers[qtyIdx];

  return mapping;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else inQuotes = !inQuotes;
    } else if ((ch === "," || ch === ";") && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function parseBomCsv(text: string, mappingOverride?: Record<string, string>): BomParseResult {
  const lines = text.replace(/\r\n/g, "\n").split("\n").filter((l) => l.trim());
  const warnings: string[] = [];
  if (lines.length < 2) {
    return { rows: [], headers: [], mapping: {}, warnings: ["BOM file has no data rows."] };
  }

  const headers = parseCsvLine(lines[0]);
  const mapping = { ...detectMapping(headers), ...mappingOverride };
  if (!mapping.designator) warnings.push("Could not detect a Reference/Designator column.");
  if (!mapping.mpn && !mapping.value) warnings.push("No MPN or Value column — LCSC matching will be limited.");

  const rows: BomRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    if (cells.every((c) => !c.trim())) continue;
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      raw[h] = cells[idx] ?? "";
    });
    const pick = (key: string) => (mapping[key] ? raw[mapping[key]]?.trim() ?? "" : "");

    const qtyRaw = pick("qty");
    const qty = Math.max(1, Math.round(Number(qtyRaw.replace(/[^\d.]/g, "")) || 1));

    rows.push({
      designator: pick("designator") || `LINE${i}`,
      qty,
      mpn: pick("mpn"),
      manufacturer: pick("manufacturer"),
      description: pick("description"),
      footprint: pick("footprint"),
      value: pick("value"),
      raw,
    });
  }

  return { rows, headers, mapping, warnings };
}

function buildBomFromTable(headers: string[], dataRows: string[][]): BomParseResult {
  const warnings: string[] = [];
  const mapping = detectMapping(headers);
  if (!mapping.designator) warnings.push("Could not detect a Reference/Designator column.");
  if (!mapping.mpn && !mapping.value) warnings.push("No MPN or Value column — LCSC matching will be limited.");

  const rows: BomRow[] = [];
  dataRows.forEach((cells, i) => {
    if (cells.every((c) => !String(c).trim())) return;
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      raw[h] = String(cells[idx] ?? "").trim();
    });
    const pick = (key: string) => (mapping[key] ? raw[mapping[key]] ?? "" : "");
    const qtyRaw = pick("qty");
    const qty = Math.max(1, Math.round(Number(qtyRaw.replace(/[^\d.]/g, "")) || 1));
    rows.push({
      designator: pick("designator") || `LINE${i + 2}`,
      qty,
      mpn: pick("mpn"),
      manufacturer: pick("manufacturer"),
      description: pick("description"),
      footprint: pick("footprint"),
      value: pick("value"),
      raw,
    });
  });

  return { rows, headers, mapping, warnings };
}

export async function parseBomBytes(buffer: ArrayBuffer, fileName: string): Promise<BomParseResult> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    return parseBomCsv(new TextDecoder().decode(buffer));
  }
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(buffer, { type: "array" });
    const sheetName = wb.SheetNames[0];
    if (!sheetName) {
      return { rows: [], headers: [], mapping: {}, warnings: ["Excel file has no sheets."] };
    }
    const grid = XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets[sheetName], {
      header: 1,
      defval: "",
    });
    if (grid.length < 2) {
      return { rows: [], headers: [], mapping: {}, warnings: ["Excel BOM has no data rows."] };
    }
    const headers = grid[0].map((c) => String(c).trim());
    const dataRows = grid.slice(1).map((row) => row.map((c) => String(c).trim()));
    return buildBomFromTable(headers, dataRows);
  }
  return { rows: [], headers: [], mapping: {}, warnings: ["Unsupported BOM format. Use .csv or .xlsx."] };
}