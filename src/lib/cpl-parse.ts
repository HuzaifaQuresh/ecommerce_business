/**
 * CPL / centroid (pick & place) file parsing — CSV and Excel.
 */

export type CplRow = {
  designator: string;
  xMm: number;
  yMm: number;
  rotation: number;
  side: "top" | "bottom" | "unknown";
  raw: Record<string, string>;
};

export type CplParseResult = {
  rows: CplRow[];
  headers: string[];
  mapping: Record<string, string>;
  warnings: string[];
};

const CPL_ALIASES: Record<string, string[]> = {
  designator: ["designator", "reference", "ref", "refdes", "component", "comp"],
  x: ["mid x", "x", "posx", "center-x", "centroid x", "pcb x"],
  y: ["mid y", "y", "posy", "center-y", "centroid y", "pcb y"],
  rotation: ["rotation", "rot", "angle", "orient"],
  side: ["layer", "side", "tb", "top/bottom", "placement"],
};

function normHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[_\s]+/g, " ");
}

function detectCplMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const normalized = headers.map(normHeader);
  for (const [field, aliases] of Object.entries(CPL_ALIASES)) {
    const idx = normalized.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));
    if (idx >= 0) mapping[field] = headers[idx];
  }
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

function parseSide(raw: string): CplRow["side"] {
  const s = raw.trim().toLowerCase();
  if (!s) return "unknown";
  if (s.startsWith("b") || s.includes("bottom")) return "bottom";
  if (s.startsWith("t") || s.includes("top")) return "top";
  return "unknown";
}

function buildRows(headers: string[], dataRows: string[][]): CplParseResult {
  const warnings: string[] = [];
  const mapping = detectCplMapping(headers);
  if (!mapping.designator) warnings.push("Could not detect Reference/Designator column.");
  if (!mapping.x || !mapping.y) warnings.push("Could not detect X/Y placement columns.");

  const rows: CplRow[] = [];
  const seen = new Set<string>();

  dataRows.forEach((cells, i) => {
    if (cells.every((c) => !String(c).trim())) return;
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      raw[h] = String(cells[idx] ?? "").trim();
    });
    const pick = (key: string) => (mapping[key] ? raw[mapping[key]] ?? "" : "");

    const designator = pick("designator") || `P${i + 1}`;
    if (seen.has(designator)) warnings.push(`Duplicate designator in CPL: ${designator}`);
    seen.add(designator);

    const xMm = Number.parseFloat(pick("x").replace(/[^\d.-]/g, "")) || 0;
    const yMm = Number.parseFloat(pick("y").replace(/[^\d.-]/g, "")) || 0;
    const rotation = Number.parseFloat(pick("rotation").replace(/[^\d.-]/g, "")) || 0;

    rows.push({
      designator,
      xMm,
      yMm,
      rotation,
      side: parseSide(pick("side")),
      raw,
    });
  });

  return { rows, headers, mapping, warnings };
}

export function parseCplCsv(text: string): CplParseResult {
  const lines = text.replace(/\r\n/g, "\n").split("\n").filter((l) => l.trim());
  if (lines.length < 2) {
    return { rows: [], headers: [], mapping: {}, warnings: ["CPL file has no data rows."] };
  }
  const headers = parseCsvLine(lines[0]);
  const dataRows = lines.slice(1).map(parseCsvLine);
  return buildRows(headers, dataRows);
}

export async function parseCplBytes(buffer: ArrayBuffer, fileName: string): Promise<CplParseResult> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    return parseCplCsv(new TextDecoder().decode(buffer));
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
      return { rows: [], headers: [], mapping: {}, warnings: ["Excel CPL has no data rows."] };
    }
    const headers = grid[0].map((c) => String(c).trim());
    const dataRows = grid.slice(1).map((row) => row.map((c) => String(c).trim()));
    return buildRows(headers, dataRows);
  }
  return { rows: [], headers: [], mapping: {}, warnings: ["Unsupported CPL format. Use .csv or .xlsx."] };
}