import { splitDesignators, type BomRow } from "@/lib/bom-parse";
import type { CplRow } from "@/lib/cpl-parse";
import { isNonPlacementDesignator } from "@/lib/pcba-markers";

export type BomCplValidation = {
  /** True only when the files can be assembled as-is (see `issues` for every failure). */
  ok: boolean;
  /** Placed BOM references with no CPL position (missing components). */
  bomOnly: string[];
  /** CPL references that are not in the BOM (excluding DNP and fiducials / test points / holes). */
  cplOnly: string[];
  /** Same reference on more than one BOM line (or twice in one line). Fails validation. */
  duplicatesInBom: string[];
  duplicatesInCpl: string[];
  outOfBoard: Array<{ designator: string; xMm: number; yMm: number }>;
  /** BOM lines whose quantity does not match the number of references. */
  qtyMismatches: Array<{ designator: string; qty: number; refs: number }>;
  /** Do-not-place references (BOM or CPL) — skipped, not errors. */
  dnp: string[];
  /** Fiducials, test points, mounting holes found in the CPL — informational. */
  nonPlacement: string[];
  invalidCoordinates: string[];
  invalidRotation: string[];
  /** Side cell present but not top/bottom. */
  invalidSide: string[];
  /** Failures (any entry makes ok=false). */
  issues: string[];
  /** Notes that do not block assembly. */
  warnings: string[];
};

/** Expand "R1,R2" or "R1 R2" into individual refs. */
export function expandDesignators(raw: string): string[] {
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** References of all BOM lines that will be placed (DNP lines excluded). */
export function bomDesignatorSet(rows: BomRow[]): Set<string> {
  const set = new Set<string>();
  for (const row of rows) {
    if (row.dnp) continue;
    for (const d of refsOf(row)) set.add(d);
  }
  return set;
}

function refsOf(row: BomRow): string[] {
  return row.refs?.length ? row.refs : splitDesignators(row.designator);
}

const list = (items: string[], n = 5) =>
  items.slice(0, n).join(", ") + (items.length > n ? ` +${items.length - n} more` : "");

export function validateBomAgainstCpl(
  bomRows: BomRow[],
  cplRows: CplRow[],
  board?: { lengthMm: number; widthMm: number },
): BomCplValidation {
  const issues: string[] = [];
  const warnings: string[] = [];

  // --- BOM: duplicates, quantity vs references, DNP --------------------------------------
  const bomCounts = new Map<string, number>();
  const bomDnp = new Set<string>();
  const qtyMismatches: BomCplValidation["qtyMismatches"] = [];
  for (const row of bomRows) {
    const refs = refsOf(row);
    for (const d of refs) {
      bomCounts.set(d, (bomCounts.get(d) ?? 0) + 1);
      if (row.dnp) bomDnp.add(d);
    }
    if (!row.dnp && !row.qtyMissing && refs.length > 0 && row.qty !== refs.length) {
      qtyMismatches.push({ designator: row.designator, qty: row.qty, refs: refs.length });
    }
  }
  const duplicatesInBom = [...bomCounts.entries()]
    .filter(([, n]) => n > 1)
    .map(([d]) => d)
    .sort();
  const placedBom = bomDesignatorSet(bomRows);

  // --- CPL: duplicates, DNP, non-placement, coordinates, rotation, side --------------------
  const cplCounts = new Map<string, number>();
  const cplDnp = new Set<string>();
  const cplPlaced = new Map<string, CplRow>();
  const nonPlacement: string[] = [];
  for (const row of cplRows) {
    const k = row.designator.trim().toUpperCase();
    cplCounts.set(k, (cplCounts.get(k) ?? 0) + 1);
    if (row.dnp || bomDnp.has(k)) {
      cplDnp.add(k);
      continue;
    }
    if (!placedBom.has(k) && isNonPlacementDesignator(k)) {
      nonPlacement.push(k);
      continue;
    }
    cplPlaced.set(k, row);
  }
  const duplicatesInCpl = [...cplCounts.entries()]
    .filter(([, n]) => n > 1)
    .map(([d]) => d)
    .sort();

  const bomOnly = [...placedBom].filter((d) => !cplPlaced.has(d) && !cplDnp.has(d)).sort();
  const cplOnly = [...cplPlaced.keys()].filter((d) => !placedBom.has(d)).sort();

  const invalidCoordinates: string[] = [];
  const invalidRotation: string[] = [];
  const invalidSide: string[] = [];
  const outOfBoard: BomCplValidation["outOfBoard"] = [];
  const hasBoard = Boolean(board && board.lengthMm > 0 && board.widthMm > 0);
  const pad = 0.5;
  for (const [ref, row] of cplPlaced) {
    if (row.coordValid === false) {
      invalidCoordinates.push(ref);
      continue;
    }
    if (row.rotationValid === false) invalidRotation.push(ref);
    if (row.side === "unknown" && row.sideRaw) invalidSide.push(ref);
    if (
      hasBoard &&
      (row.xMm < -pad ||
        row.yMm < -pad ||
        row.xMm > board!.lengthMm + pad ||
        row.yMm > board!.widthMm + pad)
    ) {
      outOfBoard.push({ designator: row.designator, xMm: row.xMm, yMm: row.yMm });
    }
  }

  // --- Unit sanity: everything far outside the board usually means mil/inch read as mm ----
  if (
    hasBoard &&
    outOfBoard.length > 0 &&
    outOfBoard.length === cplPlaced.size - invalidCoordinates.length
  ) {
    const maxX = Math.max(...outOfBoard.map((o) => o.xMm));
    if (maxX > board!.lengthMm * 10) {
      warnings.push(
        "All placements are far outside the board — the CPL may be in mils or inches. Add the unit to the X/Y header (e.g. “Mid X (mil)”).",
      );
    }
  }

  // --- Messages ----------------------------------------------------------------------------
  if (bomOnly.length)
    issues.push(`${bomOnly.length} BOM part(s) have no position in the CPL: ${list(bomOnly)}.`);
  if (cplOnly.length)
    issues.push(`${cplOnly.length} CPL part(s) are not in the BOM: ${list(cplOnly)}.`);
  if (duplicatesInBom.length) issues.push(`Duplicate BOM designators: ${list(duplicatesInBom)}.`);
  if (duplicatesInCpl.length) issues.push(`Duplicate CPL designators: ${list(duplicatesInCpl)}.`);
  if (qtyMismatches.length) {
    issues.push(
      `${qtyMismatches.length} BOM line(s) where quantity ≠ number of designators: ${list(
        qtyMismatches.map((q) => `${q.designator} (qty ${q.qty}, ${q.refs} refs)`),
        3,
      )}.`,
    );
  }
  if (invalidCoordinates.length)
    issues.push(`Missing or invalid X/Y position: ${list(invalidCoordinates)}.`);
  if (invalidRotation.length) issues.push(`Missing or invalid rotation: ${list(invalidRotation)}.`);
  if (invalidSide.length)
    issues.push(`Unknown board side (use Top / Bottom): ${list(invalidSide)}.`);
  if (outOfBoard.length)
    issues.push(
      `${outOfBoard.length} placement(s) outside the board outline (check origin and units).`,
    );

  const dnp = [...new Set([...bomDnp, ...cplDnp])].sort();
  if (dnp.length)
    warnings.push(`${dnp.length} part(s) marked do-not-place will be skipped: ${list(dnp)}.`);
  if (nonPlacement.length)
    warnings.push(`Ignored fiducials / test points / holes: ${list(nonPlacement)}.`);

  return {
    ok: issues.length === 0,
    bomOnly,
    cplOnly,
    duplicatesInBom,
    duplicatesInCpl,
    outOfBoard,
    qtyMismatches,
    dnp,
    nonPlacement,
    invalidCoordinates,
    invalidRotation,
    invalidSide,
    issues,
    warnings,
  };
}
