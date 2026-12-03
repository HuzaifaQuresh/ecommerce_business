/**
 * CPL / centroid (pick & place) file parsing — CSV and Excel.
 */

import {
  dnpFromFlagColumns,
  isDnpValue,
  parseLengthToMm,
  parseRotation,
  unitFromHeader,
  type LengthUnit,
} from "@/lib/pcba-markers";
import {
  decodeTextFile,
  guessDesignatorColumn,
  isCoordinateHeader,
  parseDelimitedText,
  parseKicadPos,
} from "@/lib/text-table";

export type CplRow = {
  designator: string;
  /** Millimetres (converted from mil / inch when the file uses them). 0 when invalid — see coordValid. */
  xMm: number;
  yMm: number;
  /** Degrees normalised to [0, 360). 0 when invalid — see rotationValid. */
  rotation: number;
  side: "top" | "bottom" | "unknown";
  /** Original side cell (empty when the file has no side column). */
  sideRaw: string;
  coordValid: boolean;
  rotationValid: boolean;
  /** Marked "do not place" in the CPL itself. */
  dnp: boolean;
  raw: Record<string, string>;
};

export type CplParseResult = {
  rows: CplRow[];
  headers: string[];
  mapping: Record<string, string>;
  warnings: string[];
  /** Unit used for coordinates without an explicit suffix. */
  unit: LengthUnit;
  /** No X/Y columns: not a placement file (often the BOM put in the CPL box). */
  wrongFile?: boolean;
};

const CPL_ALIASES: Record<string, string[]> = {
  designator: [
    "designator",
    "reference",
    "reference designator",
    "ref",
    "refdes",
    "ref des",
    "part id",
    "partid",
    "part ref",
    "component",
    "comp",
  ],
  x: ["mid x", "x", "posx", "center-x", "centroid x", "pcb x"],
  y: ["mid y", "y", "posy", "center-y", "centroid y", "pcb y"],
  rotation: ["rotation", "rot", "angle", "orient"],
  side: ["layer", "side", "tb", "top/bottom", "placement"],
};

function normHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, " ");
}

function detectCplMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const normalized = headers.map(normHeader);
  const used = new Set<number>();
  for (const [field, aliases] of Object.entries(CPL_ALIASES)) {
    // Exact name first, then a coordinate-shaped header for X/Y, then "contains".
    let idx = normalized.findIndex((h, i) => !used.has(i) && aliases.includes(h));
    if (idx < 0 && (field === "x" || field === "y")) {
      idx = headers.findIndex((h, i) => !used.has(i) && isCoordinateHeader(h, field));
    }
    if (idx < 0) {
      idx = normalized.findIndex((h, i) => !used.has(i) && aliases.some((a) => h.includes(a)));
    }
    if (idx >= 0) {
      mapping[field] = headers[idx];
      used.add(idx);
    }
  }
  return mapping;
}

function parseSide(raw: string): CplRow["side"] {
  const s = raw.trim().toLowerCase();
  if (!s) return "unknown";
  if (["b", "bot", "bottom", "bottomlayer", "bottom layer", "back", "solder", "2"].includes(s))
    return "bottom";
  if (["t", "top", "toplayer", "top layer", "front", "component", "1"].includes(s)) return "top";
  if (s.startsWith("bottom")) return "bottom";
  if (s.startsWith("top")) return "top";
  return "unknown";
}

function buildRows(headers: string[], dataRows: string[][]): CplParseResult {
  const warnings: string[] = [];
  const mapping = detectCplMapping(headers);
  if (!mapping.designator) {
    const used = new Set(Object.values(mapping).map((h) => headers.indexOf(h)));
    const guessed = guessDesignatorColumn(headers, dataRows, used);
    if (guessed >= 0) mapping.designator = headers[guessed];
  }
  if (!mapping.x || !mapping.y) {
    warnings.push(
      "Could not find X/Y position columns. If this is your parts list (BOM), upload it in the BOM box and the X/Y placement file here.",
    );
  }
  if (!mapping.designator) warnings.push("Could not detect Reference/Designator column.");
  if (!mapping.side) warnings.push("No Layer/Side column — all parts assumed on the top side.");
  if (!mapping.rotation) warnings.push("No Rotation column — rotation assumed 0°.");

  // Coordinates without a suffix use the unit from the X/Y header, else millimetres.
  const unit: LengthUnit = unitFromHeader(mapping.x) ?? unitFromHeader(mapping.y) ?? "mm";
  if (unit !== "mm")
    warnings.push(`Coordinates are in ${unit === "mil" ? "mils" : "inches"} — converted to mm.`);

  const rows: CplRow[] = [];
  const seen = new Set<string>();

  dataRows.forEach((cells, i) => {
    if (cells.every((c) => !String(c).trim())) return;
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      raw[h] = String(cells[idx] ?? "").trim();
    });
    const pick = (key: string) => (mapping[key] ? (raw[mapping[key]] ?? "") : "");

    const designator = (pick("designator") || `P${i + 1}`).trim();
    const key = designator.toUpperCase();
    if (seen.has(key)) warnings.push(`Duplicate designator in CPL: ${designator}`);
    seen.add(key);

    const x = parseLengthToMm(pick("x"), unit);
    const y = parseLengthToMm(pick("y"), unit);
    const rotationRaw = pick("rotation");
    const rot = mapping.rotation ? parseRotation(rotationRaw) : 0;
    const sideRaw = pick("side");

    rows.push({
      designator,
      xMm: x?.mm ?? 0,
      yMm: y?.mm ?? 0,
      rotation: rot ?? 0,
      side: mapping.side ? parseSide(sideRaw) : "top",
      sideRaw,
      coordValid: Boolean(x && y),
      rotationValid: rot !== null,
      dnp:
        dnpFromFlagColumns(raw) || Object.values(raw).some((v) => isDnpValue(v) && v.length <= 12),
      raw,
    });
  });

  return { rows, headers, mapping, warnings, unit, wrongFile: !mapping.x || !mapping.y };
}

export function parseCplCsv(text: string): CplParseResult {
  const table = parseKicadPos(text) ?? parseDelimitedText(text);
  if (!table.headers.length || !table.rows.length) {
    return {
      rows: [],
      headers: [],
      mapping: {},
      warnings: ["CPL file has no data rows."],
      unit: "mm",
    };
  }
  return buildRows(table.headers, table.rows);
}

export async function parseCplBytes(
  buffer: ArrayBuffer,
  fileName: string,
): Promise<CplParseResult> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".csv") || lower.endsWith(".txt") || lower.endsWith(".pos")) {
    return parseCplCsv(decodeTextFile(buffer));
  }
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(buffer, { type: "array" });
    const sheetName = wb.SheetNames[0];
    if (!sheetName) {
      return {
        rows: [],
        headers: [],
        mapping: {},
        warnings: ["Excel file has no sheets."],
        unit: "mm",
      };
    }
    const grid = XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets[sheetName], {
      header: 1,
      defval: "",
    });
    if (grid.length < 2) {
      return {
        rows: [],
        headers: [],
        mapping: {},
        warnings: ["Excel CPL has no data rows."],
        unit: "mm",
      };
    }
    const headers = grid[0].map((c) => String(c).trim());
    const dataRows = grid.slice(1).map((row) => row.map((c) => String(c).trim()));
    return buildRows(headers, dataRows);
  }
  return {
    rows: [],
    headers: [],
    mapping: {},
    warnings: ["Unsupported CPL format. Use .csv, .txt, .pos or .xlsx."],
    unit: "mm",
  };
}
