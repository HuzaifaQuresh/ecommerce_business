import { cn } from "@/lib/utils";

export type WizardStep = { id: string; label: string };

const FAB_STEPS: WizardStep[] = [
  { id: "gerber", label: "Gerber" },
  { id: "view", label: "Preview" },
  { id: "config", label: "Options" },
  { id: "quote", label: "Quote" },
  { id: "submit", label: "Submit" },
];

const PCBA_STEPS: WizardStep[] = [
  { id: "gerber", label: "Gerber" },
  { id: "view", label: "Preview" },
  { id: "pcb", label: "PCB spec" },
  { id: "bom", label: "BOM (parts list)" },
  { id: "cpl", label: "CPL (placement X, Y)" },
  { id: "quote", label: "Quote" },
  { id: "submit", label: "Submit" },
];

export function computePcbWizardStep(input: {
  mode: "fab" | "pcba";
  hasGerber: boolean;
  hasAnalysis: boolean;
  hasBom: boolean;
  hasCpl: boolean;
  submitted?: boolean;
}): number {
  if (input.submitted) return input.mode === "pcba" ? 6 : 4;
  if (input.mode === "pcba") {
    // Steps: 0 Gerber · 1 Preview · 2 PCB spec · 3 BOM · 4 CPL · 5 Quote · 6 Submit.
    // The Gerber analysis fills the preview and board spec, so the next job is the BOM.
    if (input.hasCpl && input.hasBom) return 5;
    if (input.hasBom) return 4;
    if (input.hasAnalysis) return 3;
    return 0;
  }
  if (input.hasAnalysis) return 1;
  if (input.hasGerber) return 0;
  return 0;
}

type Props = {
  mode: "fab" | "pcba";
  activeIndex: number;
  /** Custom step list (service quotes); overrides the fab / pcba steps. */
  steps?: WizardStep[];
  className?: string;
};

export function PcbOrderWizard({ mode, activeIndex, steps: customSteps, className }: Props) {
  const steps = customSteps ?? (mode === "pcba" ? PCBA_STEPS : FAB_STEPS);

  return (
    <nav className={cn("mb-4 overflow-x-auto", className)} aria-label="Order progress">
      <ol className="flex min-w-max items-center gap-1 sm:gap-2">
        {steps.map((step, idx) => {
          const done = idx < activeIndex;
          const current = idx === activeIndex;
          return (
            <li key={step.id} className="flex items-center gap-1 sm:gap-2">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold sm:text-[11px]",
                  done && "bg-emerald-100 text-emerald-800",
                  current && "bg-[#0052B4] text-white",
                  !done && !current && "bg-slate-100 text-slate-500",
                )}
              >
                {idx + 1}. {step.label}
              </span>
              {idx < steps.length - 1 ? (
                <span className="hidden h-px w-3 bg-slate-200 sm:inline sm:w-6" aria-hidden />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
