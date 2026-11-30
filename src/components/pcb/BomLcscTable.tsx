import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEFAULT_PCB_PRICING, type PcbPricingRates } from "@/lib/pcb-pricing";

export type BomLcscLine = {
  designator: string;
  qty: number;
  mpn: string;
  description: string;
  footprint: string;
  status: string;
  lcscPart: string | null;
  unitPriceUsd: number;
  totalUsd: number;
  stock: number | null;
};

type Props = {
  lines: BomLcscLine[];
  loading?: boolean;
  lcscConfigured: boolean;
  hint?: string;
  warnings?: string[];
  rates?: PcbPricingRates;
  className?: string;
};

const STATUS_COLORS: Record<string, string> = {
  exact: "text-emerald-700 bg-emerald-50",
  alternative: "text-amber-800 bg-amber-50",
  multiple: "text-blue-800 bg-blue-50",
  not_found: "text-rose-800 bg-rose-50",
  out_of_stock: "text-orange-800 bg-orange-50",
  manual_review: "text-slate-700 bg-slate-100",
};

export function BomLcscTable({
  lines,
  loading,
  lcscConfigured,
  hint,
  warnings,
  rates = DEFAULT_PCB_PRICING,
  className,
}: Props) {
  if (!loading && !lines.length) return null;

  const usdPkr = rates.usdToPkr;
  const margin = rates.componentProcurementMargin;
  const grandTotalPkr = lines.reduce((sum, row) => {
    const customerUsd = row.totalUsd * (1 + margin);
    return sum + customerUsd * usdPkr;
  }, 0);

  return (
    <div className={cn("rounded-xl border border-slate-200 bg-white overflow-hidden", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <h4 className="text-xs font-bold text-slate-800">BOM → LCSC component check</h4>
        {loading ? (
          <span className="inline-flex items-center gap-1 text-[10px] text-[#0052B4]">
            <Loader2 className="h-3 w-3 animate-spin" /> Matching parts…
          </span>
        ) : (
          <span
            className={cn(
              "text-[10px] font-semibold px-2 py-0.5 rounded-full",
              lcscConfigured ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800",
            )}
          >
            {lcscConfigured ? "Live LCSC API" : "API pending — parsed BOM only"}
          </span>
        )}
      </div>

      {!lcscConfigured && hint ? (
        <p className="text-[11px] text-amber-900 bg-amber-50/80 px-3 py-2 border-b border-amber-100">
          {hint}{" "}
          <a
            href="https://www.lcsc.com/agent/apply"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#0052B4] underline"
          >
            LCSC application
          </a>
        </p>
      ) : null}
      {warnings?.length ? (
        <ul className="text-[10px] text-slate-600 px-3 py-2 border-b border-slate-100 list-disc pl-5">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px]">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-2 py-2 font-semibold">Ref</th>
              <th className="px-2 py-2 font-semibold">MPN</th>
              <th className="px-2 py-2 font-semibold">Qty</th>
              <th className="px-2 py-2 font-semibold">LCSC</th>
              <th className="px-2 py-2 font-semibold">Unit (USD)</th>
              <th className="px-2 py-2 font-semibold">Total (USD)</th>
              <th className="px-2 py-2 font-semibold">Stock</th>
              <th className="px-2 py-2 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((row) => (
              <tr key={`${row.designator}-${row.mpn}`} className="border-t border-slate-100">
                <td className="px-2 py-2 font-mono">{row.designator}</td>
                <td className="px-2 py-2 max-w-[120px] truncate" title={row.mpn}>
                  {row.mpn || "—"}
                </td>
                <td className="px-2 py-2 text-center">{row.qty}</td>
                <td className="px-2 py-2 font-mono text-[#0052B4]">{row.lcscPart ?? "—"}</td>
                <td className="px-2 py-2">{lcscConfigured && row.unitPriceUsd > 0 ? row.unitPriceUsd.toFixed(4) : "—"}</td>
                <td className="px-2 py-2">{lcscConfigured && row.totalUsd > 0 ? row.totalUsd.toFixed(2) : "—"}</td>
                <td className="px-2 py-2">{row.stock ?? "—"}</td>
                <td className="px-2 py-2">
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase",
                      STATUS_COLORS[row.status] ?? STATUS_COLORS.manual_review,
                    )}
                  >
                    {row.status.replace(/_/g, " ")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {lines.length > 0 && lcscConfigured ? (
        <div className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
          Est. components (incl. {Math.round(margin * 100)}% procurement margin, USD→PKR {usdPkr}):{" "}
          <strong className="text-slate-900">Rs. {Math.round(grandTotalPkr).toLocaleString()}</strong>
        </div>
      ) : null}
    </div>
  );
}