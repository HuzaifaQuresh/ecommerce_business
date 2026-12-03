/**
 * Shared reader for text-based BOM / CPL files (CSV, TSV, TXT, KiCad .pos).
 *
 * Handles the export formats customers actually send:
 * - UTF-8 with or without a byte-order mark (Excel "CSV UTF-8").
 * - UTF-16 LE/BE (EasyEDA / JLCPCB BOM and pick-and-place exports, Excel "Unicode text").
 * - Comma, semicolon (European Excel) or tab separated columns.
 */

/** Decode file bytes to text, detecting UTF-16 (with or without BOM) and stripping a UTF-8 BOM. */
export function decodeTextFile(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  }
  const utf16 = guessUtf16WithoutBom(bytes);
  if (utf16) return new TextDecoder(utf16).decode(bytes);
  return new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
}

/** Plain ASCII text saved as UTF-16 has a NUL in every other byte. */
function guessUtf16WithoutBom(bytes: Uint8Array): "utf-16le" | "utf-16be" | null {
  const n = Math.min(bytes.length, 512) & ~1;
  if (n < 4) return null;
  let evenNul = 0;
  let oddNul = 0;
  for (let i = 0; i < n; i += 2) {
    if (bytes[i] === 0) evenNul += 1;
    if (bytes[i + 1] === 0) oddNul += 1;
  }
  const pairs = n / 2;
  if (oddNul > pairs * 0.6 && evenNul < pairs * 0.1) return "utf-16le";
  if (evenNul > pairs * 0.6 && oddNul < pairs * 0.1) return "utf-16be";
  return null;
}

/** True when the bytes look like UTF-16 text (BOM or NUL pattern). */
export function looksLikeUtf16Text(head: Uint8Array): boolean {
  if (head.length >= 2 && head[0] === 0xff && head[1] === 0xfe) return true;
  if (head.length >= 2 && head[0] === 0xfe && head[1] === 0xff) return true;
  return guessUtf16WithoutBom(head) !== null;
}

/** A single reference designator such as R1, C12, U3A, LED2, IRGV5. */
const DESIGNATOR_RE = /^[A-Z]{1,6}_?\d{1,5}[A-Z]?$/i;

export function looksLikeDesignator(s: string): boolean {
  return DESIGNATOR_RE.test(s.trim());
}

/**
 * When no header names the designator column, pick the column whose cells look like
 * designators ("U1", "C1, C2"). Returns -1 when no column is convincing.
 */
export function guessDesignatorColumn(
  headers: string[],
  rows: string[][],
  exclude: Set<number> = new Set(),
): number {
  let best = -1;
  let bestRatio = 0;
  for (let col = 0; col < headers.length; col += 1) {
    if (exclude.has(col)) continue;
    let filled = 0;
    let hits = 0;
    for (const r of rows) {
      const cell = String(r[col] ?? "").trim();
      if (!cell) continue;
      filled += 1;
      const tokens = cell.split(/[,;\s]+/).filter(Boolean);
      if (tokens.length && tokens.every(looksLikeDesignator)) hits += 1;
    }
    if (filled < Math.max(1, rows.length * 0.5)) continue;
    const ratio = hits / filled;
    if (ratio >= 0.6 && ratio > bestRatio) {
      best = col;
      bestRatio = ratio;
    }
  }
  return best;
}

/** Header looks like an X or Y coordinate column ("X", "Mid X", "PosX", "Center-X(mm)"). */
export function isCoordinateHeader(header: string, axis: "x" | "y"): boolean {
  const h = header
    .trim()
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .replace(/[_\s-]+/g, " ")
    .trim();
  return new RegExp(`^(mid |pos ?|center ?|centroid |pcb |ref )?${axis}$`).test(h);
}

export type Delimiter = "\t" | "," | ";";

/**
 * Pick the column separator from the header line. Tab wins when present, because tab-separated
 * exports keep commas inside cells ("C1,C2,C3"). Otherwise the more frequent of comma / semicolon.
 */
export function detectDelimiter(headerLine: string): Delimiter {
  if (headerLine.includes("\t")) return "\t";
  const commas = countOutsideQuotes(headerLine, ",");
  const semis = countOutsideQuotes(headerLine, ";");
  return semis > commas ? ";" : ",";
}

function countOutsideQuotes(line: string, ch: string): number {
  let inQuotes = false;
  let count = 0;
  for (const c of line) {
    if (c === '"') inQuotes = !inQuotes;
    else if (c === ch && !inQuotes) count += 1;
  }
  return count;
}

/** Split one line on the given separator, honouring double quotes ("" = literal quote). */
export function splitDelimitedLine(line: string, delimiter: Delimiter): string[] {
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
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** Text → header + data rows. Blank lines are dropped. */
export function parseDelimitedText(text: string): { headers: string[]; rows: string[][] } {
  const lines = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((l) => l.trim());
  if (!lines.length) return { headers: [], rows: [] };
  const delimiter = detectDelimiter(lines[0]);
  return {
    headers: splitDelimitedLine(lines[0], delimiter),
    rows: lines.slice(1).map((l) => splitDelimitedLine(l, delimiter)),
  };
}

/**
 * KiCad ".pos" ASCII placement file:
 *   ## Unit = mm, Angle = deg.
 *   # Ref     Val       Package        PosX       PosY       Rot  Side
 *   C1        100n      C_0402         10.0000    -5.0000    90.0000  top
 * Returns null when the text is not in that layout.
 */
export function parseKicadPos(text: string): { headers: string[]; rows: string[][] } | null {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const headerLine = lines.find((l) => /^#\s*Ref\b/i.test(l.trim()));
  if (!headerLine) return null;
  const unitLine = lines.find((l) => /^##\s*Unit\s*=/i.test(l.trim()));
  const unitSuffix = unitLine && /inch/i.test(unitLine) ? " (in)" : " (mm)";
  const headers = headerLine
    .trim()
    .replace(/^#\s*/, "")
    .split(/\s+/)
    .map((h) => (/^pos[xy]$/i.test(h) ? h + unitSuffix : h));
  const packageIdx = headers.findIndex((h) => /^package$/i.test(h));
  const rows = lines
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const cells = l.split(/\s+/);
      // A value with spaces spreads over extra cells: fold the overflow back into Package.
      const extra = cells.length - headers.length;
      if (extra > 0 && packageIdx > 0) {
        cells.splice(
          packageIdx,
          extra + 1,
          cells.slice(packageIdx, packageIdx + extra + 1).join(" "),
        );
      }
      return cells;
    });
  return { headers, rows };
}
