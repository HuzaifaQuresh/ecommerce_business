/**
 * BOM spreadsheet extraction (CSV / TSV / TXT / XLSX). Column auto-map + manual override support.
 */

import { dnpFromFlagColumns, isDnpValue, mentionsDnp } from "@/lib/pcba-markers";
import {
  decodeTextFile,
  guessDesignatorColumn,
  isCoordinateHeader,
  looksLikeDesignator,
  parseDelimitedText,
} from "@/lib/text-table";

export type BomRow = {
  designator: string;
  /** Individual references from the designator cell ("R1,R2 R3" → R1, R2, R3). */
  refs: string[];
  qty: number;
  /** Quantity column as written was missing / unreadable (qty then falls back to refs count or 1). */
  qtyMissing: boolean;
  /** Do-not-place line: flagged column, DNP/NC value, "do not place" text, or quantity 0. */
  dnp: boolean;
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
  /** The file has X/Y position columns and no part values: a CPL put in the BOM box. */
  wrongFile?: boolean;
};

const HEADER_ALIASES: Record<
  keyof Omit<BomRow, "raw" | "qty" | "refs" | "qtyMissing" | "dnp">,
  string[]
> = {
  designator: [
    "designator",
    "designators",
    "reference",
    "reference designator",
    "ref",
    "refdes",
    "ref des",
    "refs",
    "part ref",
    "part id",
    "partid",
  ],
  mpn: [
    "mpn",
    "manufacturer part number",
    "manufacturer part",
    "mfr part",
    "mfr. part",
    "part number",
    "part no",
    "pn",
  ],
  manufacturer: ["manufacturer", "mfr", "brand", "vendor"],
  description: ["description", "desc", "part description", "comment"],
  footprint: ["footprint", "package", "pkg", "case"],
  value: ["value", "val", "component value"],
};

function normHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, " ");
}

function detectMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const normalized = headers.map(normHeader);

  const used = new Set<number>();
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    // Exact header match first, then "contains"; a column is only used for one field
    // (so "Manufacturer Part" is the part number, not the manufacturer name).
    let idx = normalized.findIndex((h, i) => !used.has(i) && aliases.includes(h));
    if (idx < 0) {
      idx = normalized.findIndex((h, i) => !used.has(i) && aliases.some((a) => h.includes(a)));
    }
    if (idx >= 0) {
      mapping[field] = headers[idx];
      used.add(idx);
    }
  }

  const qtyIdx = normalized.findIndex((h) => /^qty$|^quantity$|^count$/.test(h));
  if (qtyIdx >= 0) mapping.qty = headers[qtyIdx];

  return mapping;
}

/**
 * Expand "R1,R2" / "R1 R2" / "R1;R2" into individual references (upper-cased).
 * A name with a space that is not a list of designators ("IR SEN") stays one reference.
 */
export function splitDesignators(raw: string): string[] {
  return raw
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((part) => {
      const words = part.split(/\s+/);
      return words.length > 1 && words.every(looksLikeDesignator) ? words : [words.join(" ")];
    })
    .map((s) => s.toUpperCase());
}

function makeRow(
  raw: Record<string, string>,
  pick: (key: string) => string,
  fallbackRef: string,
): BomRow {
  const designator = pick("designator") || fallbackRef;
  const refs = splitDesignators(designator);
  const qtyRaw = pick("qty").trim();
  const qtyNum = qtyRaw === "" ? NaN : Number(qtyRaw.replace(/[^\d.]/g, ""));
  const qtyMissing = !Number.isFinite(qtyNum);
  const qty = qtyMissing ? Math.max(1, refs.length) : Math.max(0, Math.round(qtyNum));
  const value = pick("value");
  const description = pick("description");
  const dnp =
    (!qtyMissing && qty === 0) ||
    dnpFromFlagColumns(raw) ||
    isDnpValue(value) ||
    isDnpValue(pick("mpn")) ||
    mentionsDnp(description);
  return {
    designator,
    refs,
    qty,
    qtyMissing,
    dnp,
    mpn: pick("mpn"),
    manufacturer: pick("manufacturer"),
    description,
    footprint: pick("footprint"),
    value,
    raw,
  };
}

export function parseBomCsv(
  text: string,
  mappingOverride?: Record<string, string>,
): BomParseResult {
  const table = parseDelimitedText(text);
  if (!table.headers.length || !table.rows.length) {
    return { rows: [], headers: [], mapping: {}, warnings: ["BOM file has no data rows."] };
  }
  return buildBomFromTable(table.headers, table.rows, mappingOverride);
}

function buildBomFromTable(
  headers: string[],
  dataRows: string[][],
  mappingOverride?: Record<string, string>,
): BomParseResult {
  const warnings: string[] = [];
  const mapping = { ...detectMapping(headers), ...mappingOverride };
  if (!mapping.designator) {
    const used = new Set(
      Object.values(mapping)
        .map((h) => headers.indexOf(h))
        .filter((i) => i >= 0),
    );
    const guessed = guessDesignatorColumn(headers, dataRows, used);
    if (guessed >= 0) mapping.designator = headers[guessed];
  }
  const looksLikeCpl =
    headers.some((h) => isCoordinateHeader(h, "x")) &&
    headers.some((h) => isCoordinateHeader(h, "y")) &&
    !mapping.mpn &&
    !mapping.value;
  if (looksLikeCpl) {
    warnings.push(
      "This looks like a placement (CPL) file with X/Y positions, not a BOM. Please upload your parts list (BOM) here and the X/Y file in the CPL box.",
    );
  } else {
    if (!mapping.designator) warnings.push("Could not detect a Reference/Designator column.");
    if (!mapping.mpn && !mapping.value)
      warnings.push("No MPN or Value column — LCSC matching will be limited.");
  }

  const rows: BomRow[] = [];
  dataRows.forEach((cells, i) => {
    if (cells.every((c) => !String(c).trim())) return;
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      raw[h] = String(cells[idx] ?? "").trim();
    });
    const pick = (key: string) => (mapping[key] ? (raw[mapping[key]] ?? "") : "");
    rows.push(makeRow(raw, pick, `LINE${i + 2}`));
  });

  return { rows, headers, mapping, warnings, wrongFile: looksLikeCpl };
}

export async function parseBomBytes(
  buffer: ArrayBuffer,
  fileName: string,
): Promise<BomParseResult> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    return parseBomCsv(decodeTextFile(buffer));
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
  return {
    rows: [],
    headers: [],
    mapping: {},
    warnings: ["Unsupported BOM format. Use .csv or .xlsx."],
  };
}
