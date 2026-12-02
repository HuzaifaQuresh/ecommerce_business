import type { BomCplValidation } from "@/lib/bom-cpl-validate";
import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

type Props = {
  validation: BomCplValidation | null;
  cplCount?: number;
  className?: string;
};

export function CplValidationReport({ validation, cplCount, className }: Props) {
  if (!validation || !cplCount) return null;

  return (
    <div
      className={cn(
        "mt-3 rounded-lg border px-3 py-2 text-[11px]",
        validation.ok
          ? "border-emerald-200 bg-emerald-50/80 text-emerald-900"
          : "border-amber-200 bg-amber-50/80 text-amber-950",
        className,
      )}
    >
      <div className="flex items-center gap-2 font-semibold">
        {validation.ok ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
        ) : (
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
        )}
        BOM + CPL validation — {cplCount} placement rows
      </div>
      {validation.ok ? (
        <p className="mt-1 text-emerald-800">
          All placed BOM parts have a position in the CPL, with valid coordinates, rotation and
          side.
        </p>
      ) : (
        <ul className="mt-2 list-disc space-y-0.5 pl-4">
          {validation.issues.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      )}
      {validation.warnings?.length ? (
        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-slate-600">
          {validation.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
