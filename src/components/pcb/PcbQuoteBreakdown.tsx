import type { BomLcscLine } from "@/components/pcb/BomLcscTable";
import { DEFAULT_PCB_PRICING, type PcbPricingRates } from "@/lib/pcb-pricing";
import { cn } from "@/lib/utils";

type Props = {
  pcbCostPkr: number;
  assemblyCostPkr: number;
  stencilCostPkr: number;
  lcscConfigured: boolean;
  bomLines: BomLcscLine[];
  rates?: PcbPricingRates;
  className?: string;
};

export function PcbQuoteBreakdown({
  pcbCostPkr,
  assemblyCostPkr,
  stencilCostPkr,
  lcscConfigured,
  bomLines,
  rates = DEFAULT_PCB_PRICING,
  className,
}: Props) {
  const margin = rates.componentProcurementMargin;
  const usdPkr = rates.usdToPkr;
  const componentsUsd = bomLines.reduce((s, l) => s + l.totalUsd, 0);
  const componentsCustomerPkr = Math.round(componentsUsd * (1 + margin) * usdPkr);
  const grand = pcbCostPkr + assemblyCostPkr + stencilCostPkr + (lcscConfigured ? componentsCustomerPkr : 0);

  return (
    <div className={cn("rounded-xl border border-slate-200 bg-white p-4 text-[11px] text-slate-700", className)}>
      <h4 className="text-xs font-bold text-slate-900">Quotation breakdown (PKR)</h4>
      <dl className="mt-2 space-y-1.5">
        <div className="flex justify-between gap-4">
          <dt>PCB fabrication</dt>
          <dd className="font-semibold text-slate-900">Rs. {pcbCostPkr.toLocaleString()}</dd>
        </div>
        {assemblyCostPkr > 0 ? (
          <div className="flex justify-between gap-4">
            <dt>SMT / assembly</dt>
            <dd className="font-semibold text-slate-900">Rs. {assemblyCostPkr.toLocaleString()}</dd>
          </div>
        ) : null}
        {stencilCostPkr > 0 ? (
          <div className="flex justify-between gap-4">
            <dt>Stencil</dt>
            <dd className="font-semibold text-slate-900">Rs. {stencilCostPkr.toLocaleString()}</dd>
          </div>
        ) : null}
        {bomLines.length > 0 ? (
          <div className="flex justify-between gap-4">
            <dt>
              Components {lcscConfigured ? `(LCSC + ${Math.round(margin * 100)}% margin)` : "(estimate after LCSC API)"}
            </dt>
            <dd className="font-semibold text-slate-900">
              {lcscConfigured ? `Rs. ${componentsCustomerPkr.toLocaleString()}` : "—"}
            </dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-4 border-t border-slate-100 pt-2 text-sm">
          <dt className="font-bold text-slate-900">Grand total</dt>
          <dd className="font-bold text-[#0052B4]">Rs. {grand.toLocaleString()}</dd>
        </div>
      </dl>
    </div>
  );
}