import { useMemo } from "react";
import type { BomRow } from "@/lib/bom-parse";
import type { CplRow } from "@/lib/cpl-parse";
import { cn } from "@/lib/utils";

type Props = {
  bomRows: BomRow[];
  cplRows?: CplRow[];
  className?: string;
};

type Placement = "top" | "bottom" | "both" | "missing" | "dnp" | "none";

/**
 * Customer-facing view of the uploaded BOM: every line with value, footprint and quantity,
 * and — once the CPL is uploaded — whether each part has a position on the board.
 */
export function BomPreview({ bomRows, cplRows = [], className }: Props) {
  const cplByRef = useMemo(() => {
    const m = new Map<string, CplRow>();
    for (const r of cplRows) m.set(r.designator.toUpperCase(), r);
    return m;
  }, [cplRows]);
  const hasCpl = cplRows.length > 0;

  const lines = useMemo(
    () =>
      bomRows.map((row) => {
        let placement: Placement = "none";
        if (row.dnp) placement = "dnp";
        else if (hasCpl) {
          const found = row.refs.map((r) => cplByRef.get(r));
          if (found.some((f) => !f)) placement = "missing";
          else {
            const sides = new Set(found.map((f) => (f!.side === "bottom" ? "bottom" : "top")));
            placement = sides.size > 1 ? "both" : sides.has("bottom") ? "bottom" : "top";
          }
        }
        return { row, placement };
      }),
    [bomRows, cplByRef, hasCpl],
  );

  const toPlace = bomRows.filter((r) => !r.dnp).reduce((n, r) => n + r.qty, 0);
  const dnpCount = bomRows.filter((r) => r.dnp).length;
  const placedLines = lines.filter((l) => ["top", "bottom", "both"].includes(l.placement)).length;
  const missingLines = lines.filter((l) => l.placement === "missing").length;
  const activeLines = lines.filter((l) => l.placement !== "dnp").length;

  if (!bomRows.length) return null;

  return (
    <div className={cn("mt-3 rounded-lg border border-slate-200 bg-white p-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-800">BOM view — Bill of Materials</p>
        <div className="flex flex-wrap gap-1.5 text-[10px] font-medium">
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
            {bomRows.length} lines
          </span>
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-800">
            {toPlace} parts to place
          </span>
          {dnpCount ? (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">
              {dnpCount} do-not-place
            </span>
          ) : null}
          {hasCpl ? (
            <span
              className={cn(
                "rounded-full px-2 py-0.5",
                missingLines ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700",
              )}
            >
              {placedLines}/{activeLines} placed on board
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">
              Add CPL to place parts
            </span>
          )}
        </div>
      </div>

      <div className="mt-2 max-h-[300px] overflow-auto rounded-md border border-slate-100">
        <table className="w-full text-left text-[11px]">
          <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-2 py-1.5">#</th>
              <th className="px-2 py-1.5">Designator</th>
              <th className="px-2 py-1.5">Value / Part</th>
              <th className="px-2 py-1.5">Footprint</th>
              <th className="px-2 py-1.5 text-right">Qty</th>
              <th className="px-2 py-1.5">On board</th>
            </tr>
          </thead>
          <tbody>
            {lines.map(({ row, placement }, i) => (
              <tr
                key={`${row.designator}-${i}`}
                className={cn(
                  "border-t border-slate-100",
                  placement === "dnp" && "text-slate-400",
                  placement === "missing" && "bg-rose-50/60",
                )}
              >
                <td className="px-2 py-1 text-slate-400">{i + 1}</td>
                <td className="px-2 py-1 font-semibold text-slate-800">{row.designator}</td>
                <td className="px-2 py-1">{row.mpn || row.value || row.description || "—"}</td>
                <td className="px-2 py-1 text-slate-500">{row.footprint || "—"}</td>
                <td className="px-2 py-1 text-right">{row.qty}</td>
                <td className="px-2 py-1">
                  {placement === "top" ? (
                    <span className="text-emerald-700">✓ Top</span>
                  ) : placement === "bottom" ? (
                    <span className="text-emerald-700">✓ Bottom</span>
                  ) : placement === "both" ? (
                    <span className="text-emerald-700">✓ Top + bottom</span>
                  ) : placement === "missing" ? (
                    <span className="font-medium text-rose-700">No X/Y in CPL</span>
                  ) : placement === "dnp" ? (
                    <span>Do not place</span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
