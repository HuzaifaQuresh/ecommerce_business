import type { ReactNode } from "react";
import { CheckCircle2, FileText, Lock, MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PcbOrderWizard } from "@/components/pcb/PcbOrderWizard";
import { cn } from "@/lib/utils";

export type QuoteSummaryRow = { label: string; value: string };

type LayoutProps = {
  /** Card photo from the PCB page (admin-editable). */
  image?: string;
  imageAlt: string;
  badge: string;
  /** Short points shown on the photo banner. */
  highlights: string[];
  steps: string[];
  activeStep: number;
  summary: QuoteSummaryRow[];
  /** Big line in the dark price box, e.g. "Free engineering quote". */
  priceLabel: string;
  priceNote: string;
  files: { label: string; name: string | null }[];
  submitLabel: string;
  submitting?: boolean;
  onSubmit: () => void;
  onWhatsApp: () => void;
  children: ReactNode;
};

/**
 * Shared layout for the request-a-quote services (project design, component sourcing, equipment):
 * photo banner, numbered steps, and a summary panel with the submit button — same structure as the
 * PCB Fabrication & Assembly quote.
 */
export function ServiceQuoteLayout({
  image,
  imageAlt,
  badge,
  highlights,
  steps,
  activeStep,
  summary,
  priceLabel,
  priceNote,
  files,
  submitLabel,
  submitting,
  onSubmit,
  onWhatsApp,
  children,
}: LayoutProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="min-w-0 space-y-4 lg:col-span-8">
        <div className="relative h-44 overflow-hidden rounded-2xl bg-slate-900 sm:h-52">
          {image ? (
            <img
              src={image}
              alt={imageAlt}
              className="absolute inset-0 h-full w-full object-cover object-center"
              loading="eager"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B192C]/95 via-[#0B192C]/75 to-[#0B192C]/20" />
          <div className="relative flex h-full flex-col justify-center p-5 sm:p-7">
            <span className="w-fit rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200">
              {badge}
            </span>
            <ul className="mt-4 space-y-1.5">
              {highlights.map((h) => (
                <li key={h} className="flex items-center gap-2 text-sm font-medium text-white">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  {h}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <PcbOrderWizard
            mode="fab"
            steps={steps.map((label, i) => ({ id: `s${i}`, label }))}
            activeIndex={activeStep}
          />
          <div className="space-y-4">{children}</div>
        </div>
      </div>

      <aside className="lg:col-span-4">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:sticky lg:top-28">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">Request summary</h3>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              Free quote
            </span>
          </div>
          <dl className="space-y-2.5">
            {summary.map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-3 text-xs">
                <dt className="shrink-0 text-slate-500">{row.label}</dt>
                <dd className="text-right font-semibold text-slate-800 [overflow-wrap:anywhere]">
                  {row.value || "—"}
                </dd>
              </div>
            ))}
          </dl>
          <div className="rounded-xl bg-[#0B192C] p-4 text-white">
            <div className="text-[11px] text-slate-400">Price</div>
            <div className="mt-1 text-lg font-bold text-[#00A3E0]">{priceLabel}</div>
            <div className="mt-1 text-[11px] text-slate-300">{priceNote}</div>
          </div>
          <Button
            type="button"
            onClick={onSubmit}
            disabled={submitting}
            className="h-11 w-full rounded-xl bg-[#0052B4] text-sm font-bold text-white hover:bg-[#004192]"
          >
            <Send className="mr-2 h-4 w-4" /> {submitLabel}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onWhatsApp}
            className="h-10 w-full rounded-xl border-[#25D366]/50 text-sm font-semibold text-[#128C4A] hover:bg-[#25D366]/10"
          >
            <MessageCircle className="mr-2 h-4 w-4" /> Ask on WhatsApp
          </Button>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="font-semibold text-slate-800">Files attached</div>
            {files.map((f) => (
              <div key={f.label} className="mt-1.5 flex items-center gap-1.5 text-slate-600">
                <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="shrink-0">{f.label}:</span>
                <span
                  className={cn(
                    "truncate",
                    f.name ? "font-semibold text-slate-800" : "text-slate-400",
                  )}
                >
                  {f.name ?? "Not uploaded"}
                </span>
              </div>
            ))}
          </div>
          <ul className="space-y-1.5 text-[11px] text-slate-500">
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> No payment needed to request
              a quote
            </li>
            <li className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-slate-500" /> Your files stay private — only our
              team can open them
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

type StepProps = {
  n: number;
  title: string;
  hint?: string;
  done?: boolean;
  optional?: boolean;
  children: ReactNode;
};

/** One numbered step inside a service quote. */
export function QuoteStep({ n, title, hint, done, optional, children }: StepProps) {
  return (
    <section className="rounded-xl border border-slate-200 p-4 sm:p-5">
      <header className="mb-3 flex items-start gap-3">
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
            done ? "bg-emerald-100 text-emerald-700" : "bg-[#0052B4] text-white",
          )}
        >
          {done ? <CheckCircle2 className="h-4 w-4" /> : n}
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 sm:text-base">
            {title}
            {optional ? (
              <span className="ml-2 text-xs font-medium text-slate-400">(optional)</span>
            ) : null}
          </h3>
          {hint ? <p className="mt-0.5 text-xs text-slate-500">{hint}</p> : null}
        </div>
      </header>
      {children}
    </section>
  );
}
