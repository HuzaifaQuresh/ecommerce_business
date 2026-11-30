import { Layers, Ruler, CheckCircle2, Loader2 } from "lucide-react";
import type { GerberAnalysis } from "@/lib/gerber-analyze";
import { cn } from "@/lib/utils";

type Props = {
  analysis: GerberAnalysis;
  uploading?: boolean;
  className?: string;
  /** JLC-style single line under preview */
  variant?: "caption" | "detailed";
};

export function GerberAnalysisCard({ analysis, uploading, className, variant = "caption" }: Props) {
  if (variant === "caption") {
    return (
      <SummaryCaption
        analysis={analysis}
        uploading={uploading}
        className={className}
      />
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl border border-[#0052B4]/25 bg-gradient-to-br from-blue-50/80 to-white p-4 shadow-xs",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          Gerber read complete
        </div>
        {uploading ? (
          <span className="text-[10px] font-medium text-[#0052B4]">Saving secure copy…</span>
        ) : (
          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
            Price updated from board size
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        <Metric label="Layers" value={String(analysis.layerCount)} icon={Layers} />
        <Metric
          label="Size (mm)"
          value={`${analysis.widthMm} × ${analysis.lengthMm}`}
          icon={Ruler}
        />
        <Metric
          label="Size (in)"
          value={`${analysis.widthIn} × ${analysis.lengthIn}`}
          icon={Ruler}
        />
        <Metric label="Board area" value={`${(analysis.boardAreaMm2 / 1_000_000).toFixed(6)} m²`} icon={Layers} />
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-slate-600">{analysis.summary}</p>

      {analysis.warnings?.length ? (
        <ul className="mt-3 space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] text-amber-950 list-disc pl-4">
          {analysis.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}

      {analysis.detectedLayers.length > 0 ? (
        <details className="mt-2 group">
          <summary className="cursor-pointer text-[10px] font-semibold text-[#0052B4] hover:underline">
            {analysis.detectedLayers.length} layers detected in ZIP
          </summary>
          <ul className="mt-2 max-h-28 overflow-y-auto text-[10px] text-slate-500 space-y-0.5 font-mono">
            {analysis.detectedLayers.map((layer) => (
              <li key={layer}>{layer}</li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function SummaryCaption({
  analysis,
  uploading,
  className,
}: {
  analysis: GerberAnalysis;
  uploading?: boolean;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-center text-xs sm:text-[13px] leading-relaxed text-slate-600 px-1",
        className,
      )}
    >
      {analysis.summary}
      {analysis.warnings?.length ? (
        <span className="mt-1 block text-amber-800">⚠ {analysis.warnings[0]}</span>
      ) : null}
      {uploading ? (
        <span className="ml-1 inline-flex items-center gap-1 text-[#0052B4]">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          <span className="sr-only">Saving</span>
        </span>
      ) : null}
    </p>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Layers;
}) {
  return (
    <div className="rounded-lg border border-slate-200/80 bg-white px-2 py-2">
      <div className="flex justify-center text-[#0052B4] mb-0.5">
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="text-[10px] text-slate-500">{label}</div>
      <div className="text-xs font-bold text-slate-900 leading-tight mt-0.5">{value}</div>
    </div>
  );
}