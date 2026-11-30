import type { BomRow } from "@/lib/bom-parse";
import type { CplRow } from "@/lib/cpl-parse";

export type BomCplValidation = {
  ok: boolean;
  bomOnly: string[];
  cplOnly: string[];
  duplicatesInBom: string[];
  duplicatesInCpl: string[];
  outOfBoard: Array<{ designator: string; xMm: number; yMm: number }>;
  issues: string[];
};

/** Expand "R1,R2" or "R1 R2" into individual refs. */
export function expandDesignators(raw: string): string[] {
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function bomDesignatorSet(rows: BomRow[]): Set<string> {
  const set = new Set<string>();
  for (const row of rows) {
    for (const d of expandDesignators(row.designator)) set.add(d.toUpperCase());
  }
  return set;
}

export function validateBomAgainstCpl(
  bomRows: BomRow[],
  cplRows: CplRow[],
  board?: { lengthMm: number; widthMm: number },
): BomCplValidation {
  const bomSet = bomDesignatorSet(bomRows);
  const cplSet = new Set(cplRows.map((r) => r.designator.toUpperCase()));

  const bomOnly = [...bomSet].filter((d) => !cplSet.has(d)).sort();
  const cplOnly = [...cplSet].filter((d) => !bomSet.has(d)).sort();

  const duplicatesInBom: string[] = [];
  const bomCounts = new Map<string, number>();
  for (const row of bomRows) {
    for (const d of expandDesignators(row.designator)) {
      const k = d.toUpperCase();
      bomCounts.set(k, (bomCounts.get(k) ?? 0) + 1);
    }
  }
  for (const [d, n] of bomCounts) {
    if (n > 1) duplicatesInBom.push(d);
  }

  const cplCounts = new Map<string, number>();
  for (const row of cplRows) {
    const k = row.designator.toUpperCase();
    cplCounts.set(k, (cplCounts.get(k) ?? 0) + 1);
  }
  const duplicatesInCpl = [...cplCounts.entries()].filter(([, n]) => n > 1).map(([d]) => d);

  const outOfBoard: BomCplValidation["outOfBoard"] = [];
  if (board && board.lengthMm > 0 && board.widthMm > 0) {
    const pad = 0.5;
    for (const row of cplRows) {
      if (
        row.xMm < -pad ||
        row.yMm < -pad ||
        row.xMm > board.lengthMm + pad ||
        row.yMm > board.widthMm + pad
      ) {
        outOfBoard.push({ designator: row.designator, xMm: row.xMm, yMm: row.yMm });
      }
    }
  }

  const issues: string[] = [];
  if (bomOnly.length) issues.push(`${bomOnly.length} BOM reference(s) missing from CPL.`);
  if (cplOnly.length) issues.push(`${cplOnly.length} CPL reference(s) not in BOM.`);
  if (duplicatesInCpl.length) issues.push(`Duplicate CPL refs: ${duplicatesInCpl.slice(0, 5).join(", ")}`);
  if (outOfBoard.length) issues.push(`${outOfBoard.length} placement(s) outside board outline (check units).`);

  const ok = !bomOnly.length && !cplOnly.length && !duplicatesInCpl.length && outOfBoard.length === 0;

  return {
    ok,
    bomOnly,
    cplOnly,
    duplicatesInBom,
    duplicatesInCpl,
    outOfBoard,
    issues,
  };
}