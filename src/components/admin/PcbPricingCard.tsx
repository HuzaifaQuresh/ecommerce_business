import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_PCB_PRICING, type PcbPricingRates } from "@/lib/pcb-pricing";
import { getPcbPricingRates, savePcbPricingRates } from "@/lib/pcb-pricing-store";
import { SectionCard } from "@/components/site/PageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const LAYER_KEYS = [1, 2, 4, 6, 8] as const;
const THICKNESS_KEYS = ["0.4mm", "0.6mm", "0.8mm", "1.0mm", "1.2mm", "1.6mm", "2.0mm"];
const MASK_KEYS = ["Green", "Blue", "Red", "Black", "White", "Yellow", "Purple"];

export function PcbPricingCard() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["pcb-pricing-rates"], queryFn: () => getPcbPricingRates() });
  const [draft, setDraft] = useState<PcbPricingRates>(DEFAULT_PCB_PRICING);

  useEffect(() => {
    if (q.data?.rates) setDraft(q.data.rates);
  }, [q.data?.rates]);

  const save = useMutation({
    mutationFn: (rates: PcbPricingRates) => savePcbPricingRates({ data: rates }),
    onSuccess: () => {
      toast.success("PCB pricing saved");
      void qc.invalidateQueries({ queryKey: ["pcb-pricing-rates"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const num = (v: string, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };

  return (
    <SectionCard
      title="PCB / PCBA pricing"
      description="Rates used by the online quote calculator (no code deploy required)."
    >
      {q.isLoading ? (
        <p className="text-xs text-slate-500">Loading…</p>
      ) : (
        <div className="space-y-6">
          <section>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">General</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="USD → PKR" value={String(draft.usdToPkr)} onChange={(v) => setDraft((d) => ({ ...d, usdToPkr: num(v, d.usdToPkr) }))} />
              <Field
                label="Component margin (0.12 = 12%)"
                value={String(draft.componentProcurementMargin)}
                onChange={(v) => setDraft((d) => ({ ...d, componentProcurementMargin: num(v, d.componentProcurementMargin) }))}
              />
              <Field label="Min order (PKR)" value={String(draft.minOrderPkr)} onChange={(v) => setDraft((d) => ({ ...d, minOrderPkr: num(v, d.minOrderPkr) }))} />
              <Field label="Express delivery (PKR)" value={String(draft.shippingExpressPkr)} onChange={(v) => setDraft((d) => ({ ...d, shippingExpressPkr: num(v, d.shippingExpressPkr) }))} />
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Tooling (PKR)</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {LAYER_KEYS.map((k) => (
                <Field
                  key={`bt-${k}`}
                  label={`${k}L tooling`}
                  value={String(draft.baseTooling[k])}
                  onChange={(v) =>
                    setDraft((d) => ({ ...d, baseTooling: { ...d.baseTooling, [k]: num(v, d.baseTooling[k]) } }))
                  }
                />
              ))}
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Rate / m² (PKR)</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {LAYER_KEYS.map((k) => (
                <Field
                  key={`rs-${k}`}
                  label={`${k}L / m²`}
                  value={String(draft.ratePerSqM[k])}
                  onChange={(v) =>
                    setDraft((d) => ({ ...d, ratePerSqM: { ...d.ratePerSqM, [k]: num(v, d.ratePerSqM[k]) } }))
                  }
                />
              ))}
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Finish & copper</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="ENIG / m² (PKR)" value={String(draft.enigPerSqM)} onChange={(v) => setDraft((d) => ({ ...d, enigPerSqM: num(v, d.enigPerSqM) }))} />
              <Field label="Lead-free HASL (PKR)" value={String(draft.leadFreeHaslPkr)} onChange={(v) => setDraft((d) => ({ ...d, leadFreeHaslPkr: num(v, d.leadFreeHaslPkr) }))} />
              <Field label="2 oz multiplier" value={String(draft.copper2ozMultiplier)} onChange={(v) => setDraft((d) => ({ ...d, copper2ozMultiplier: num(v, d.copper2ozMultiplier) }))} />
              <Field label="Castellated (PKR)" value={String(draft.castellatedPkr)} onChange={(v) => setDraft((d) => ({ ...d, castellatedPkr: num(v, d.castellatedPkr) }))} />
              <Field label="Gold fingers (PKR)" value={String(draft.goldFingersPkr)} onChange={(v) => setDraft((d) => ({ ...d, goldFingersPkr: num(v, d.goldFingersPkr) }))} />
              <Field label="Flying probe (PKR)" value={String(draft.flyingProbePkr)} onChange={(v) => setDraft((d) => ({ ...d, flyingProbePkr: num(v, d.flyingProbePkr) }))} />
              <Field label="Aluminum base add (PKR)" value={String(draft.aluminumBasePkr)} onChange={(v) => setDraft((d) => ({ ...d, aluminumBasePkr: num(v, d.aluminumBasePkr) }))} />
              <Field label="TG150/170 multiplier" value={String(draft.tg150Multiplier)} onChange={(v) => setDraft((d) => ({ ...d, tg150Multiplier: num(v, d.tg150Multiplier) }))} />
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Thickness adders (PKR)</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {THICKNESS_KEYS.map((k) => (
                <Field
                  key={`th-${k}`}
                  label={k}
                  value={String(draft.thicknessAdderPkr[k] ?? 0)}
                  onChange={(v) =>
                    setDraft((d) => ({
                      ...d,
                      thicknessAdderPkr: { ...d.thicknessAdderPkr, [k]: num(v, d.thicknessAdderPkr[k] ?? 0) },
                    }))
                  }
                />
              ))}
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Solder mask colour (PKR)</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {MASK_KEYS.map((k) => (
                <Field
                  key={`mk-${k}`}
                  label={k}
                  value={String(draft.solderMaskAdderPkr[k] ?? 0)}
                  onChange={(v) =>
                    setDraft((d) => ({
                      ...d,
                      solderMaskAdderPkr: { ...d.solderMaskAdderPkr, [k]: num(v, d.solderMaskAdderPkr[k] ?? 0) },
                    }))
                  }
                />
              ))}
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">PCBA & stencil</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="PCBA economic setup" value={String(draft.pcbaEconomicSetup)} onChange={(v) => setDraft((d) => ({ ...d, pcbaEconomicSetup: num(v, d.pcbaEconomicSetup) }))} />
              <Field label="PCBA standard setup" value={String(draft.pcbaStandardSetup)} onChange={(v) => setDraft((d) => ({ ...d, pcbaStandardSetup: num(v, d.pcbaStandardSetup) }))} />
              <Field label="PCBA per board" value={String(draft.pcbaPerBoardEstimate)} onChange={(v) => setDraft((d) => ({ ...d, pcbaPerBoardEstimate: num(v, d.pcbaPerBoardEstimate) }))} />
              <Field label="Stencil framework" value={String(draft.stencilFrameworkPkr)} onChange={(v) => setDraft((d) => ({ ...d, stencilFrameworkPkr: num(v, d.stencilFrameworkPkr) }))} />
              <Field label="Stencil laser" value={String(draft.stencilLaserPkr)} onChange={(v) => setDraft((d) => ({ ...d, stencilLaserPkr: num(v, d.stencilLaserPkr) }))} />
            </div>
          </section>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={save.isPending} onClick={() => save.mutate(draft)}>
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Save pricing
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setDraft(DEFAULT_PCB_PRICING)}>
          Reset to defaults
        </Button>
        {q.data?.source === "admin" ? (
          <span className="text-[10px] text-emerald-700 self-center">Using admin rates</span>
        ) : (
          <span className="text-[10px] text-slate-500 self-center">Using built-in defaults</span>
        )}
      </div>
    </SectionCard>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label className="text-[11px] text-slate-600">{label}</Label>
      <Input className="mt-1 h-8 text-xs" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}