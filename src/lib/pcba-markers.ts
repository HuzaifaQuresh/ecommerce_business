/**
 * Shared PCBA helpers: DNP ("do not place") detection, non-placement designators and length units.
 * Used by bom-parse.ts, cpl-parse.ts and bom-cpl-validate.ts.
 */

/** Cell values that mean "do not place / not fitted". */
const DNP_VALUES = new Set([
  "DNP",
  "DNF",
  "DNI",
  "DNS",
  "NF",
  "NC",
  "NP",
  "NO LOAD",
  "NOT FITTED",
  "NOT POPULATED",
  "DO NOT PLACE",
  "DO NOT POPULATE",
  "DO NOT FIT",
  "UNFITTED",
  "NOFIT",
]);

export function isDnpValue(value: string | undefined | null): boolean {
  return DNP_VALUES.has(
    String(value ?? "")
      .trim()
      .toUpperCase(),
  );
}

/** Free-text description that clearly says the part is not placed. */
export function mentionsDnp(text: string | undefined | null): boolean {
  return /\b(DNP|DNF|DNI|do not (place|populate|fit)|not fitted|not populated)\b/i.test(
    String(text ?? ""),
  );
}

const NEGATIVE = new Set([
  "no",
  "n",
  "false",
  "0",
  "dnp",
  "dnf",
  "dni",
  "not fitted",
  "unfitted",
  "excluded",
  "exclude",
]);
const POSITIVE = new Set(["yes", "y", "true", "1", "x", "dnp", "dnf", "dni"]);

/**
 * Columns that carry a placement flag.
 * - "populate / fitted / mount / install / assemble": a negative value means DNP.
 * - "dnp / dnf / do not place / exclude": a positive value means DNP.
 */
export function dnpFromFlagColumns(raw: Record<string, string>): boolean {
  for (const [header, value] of Object.entries(raw)) {
    const h = header.trim().toLowerCase();
    const v = String(value ?? "")
      .trim()
      .toLowerCase();
    if (!v) continue;
    if (
      /^(populate|populated|fitted|fit|mount|mounted|install|installed|assemble|assembly|place|placed)\b/.test(
        h,
      )
    ) {
      if (NEGATIVE.has(v)) return true;
    } else if (
      /^(dnp|dnf|dni|do not (place|populate)|exclude( from (bom|assembly|placement))?|no assembly)\b/.test(
        h,
      )
    ) {
      if (POSITIVE.has(v)) return true;
    }
  }
  return false;
}

/**
 * Designators that appear in pick-and-place files but are not assembled components:
 * fiducials, test points, mounting holes, logos / marks.
 */
export function isNonPlacementDesignator(designator: string): boolean {
  const d = designator.trim().toUpperCase();
  return /^(FID|FD|FM|TP|MH|H|MK|MARK)\d+$/.test(d) || /^(FIDUCIAL|LOGO|MARK|REF\*+)\w*$/.test(d);
}

export type LengthUnit = "mm" | "mil" | "inch";

const TO_MM: Record<LengthUnit, number> = { mm: 1, mil: 0.0254, inch: 25.4 };

/** Unit declared in a column header, e.g. "Mid X (mil)", "PosX [mm]", "X(in)". */
export function unitFromHeader(header: string | undefined): LengthUnit | null {
  const h = String(header ?? "").toLowerCase();
  if (/\b(mils?|thou)\b|\(mil|\[mil/.test(h)) return "mil";
  if (/\b(in|inch|inches)\b|\(in\)|\[in\]|"/.test(h)) return "inch";
  if (/\bmm\b|\(mm\)|\[mm\]/.test(h)) return "mm";
  return null;
}

/**
 * Parse a coordinate like "12.5", "12.5mm", "492.1mil", "0.5in" into millimetres.
 * Returns null when the cell is empty or not a number (never silently 0).
 */
export function parseLengthToMm(
  cell: string | undefined,
  fallbackUnit: LengthUnit,
): { mm: number; unit: LengthUnit } | null {
  const s = String(cell ?? "")
    .trim()
    .toLowerCase()
    .replace(/,/g, ".");
  if (!s) return null;
  const m = s.match(/^([-+]?\d*\.?\d+(?:e[-+]?\d+)?)\s*(mm|mils?|thou|in|inch|inches|")?$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  const suffix = m[2];
  const unit: LengthUnit = !suffix
    ? fallbackUnit
    : suffix === "mm"
      ? "mm"
      : suffix.startsWith("mil") || suffix === "thou"
        ? "mil"
        : "inch";
  return { mm: Math.round(n * TO_MM[unit] * 10000) / 10000, unit };
}

/** Rotation in degrees, normalised to [0, 360). Null when missing or not a number. */
export function parseRotation(cell: string | undefined): number | null {
  const s = String(cell ?? "")
    .trim()
    .replace(/°|deg$/i, "");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return ((n % 360) + 360) % 360;
}
