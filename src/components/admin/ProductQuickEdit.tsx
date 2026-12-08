import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type QuickEditPatch = {
  price_pkr?: number;
  stock?: number;
  availability?: "in_stock" | "on_demand" | "coming_soon" | "obsolete";
};

/** Returns true when the change was saved. */
export type QuickSave = (patch: QuickEditPatch) => Promise<boolean>;

type State = "idle" | "saving" | "saved";

/**
 * Number box that saves when you press Enter or click away (Esc undoes).
 * Used for price and stock directly in the product list.
 */
export function QuickNumberField({
  value,
  label,
  prefix,
  className,
  onSave,
}: {
  value: number;
  label: string;
  prefix?: string;
  className?: string;
  onSave: (next: number) => Promise<boolean>;
}) {
  const [text, setText] = useState(String(value ?? 0));
  const [state, setState] = useState<State>("idle");

  useEffect(() => {
    if (state !== "saving") setText(String(value ?? 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const commit = async () => {
    const trimmed = text.trim();
    const next = trimmed === "" ? 0 : Math.round(Number(trimmed));
    if (!Number.isFinite(next) || next < 0) {
      setText(String(value ?? 0));
      return;
    }
    if (next === Number(value)) {
      setText(String(value ?? 0));
      return;
    }
    setState("saving");
    const ok = await onSave(next);
    if (!ok) {
      setText(String(value ?? 0));
      setState("idle");
      return;
    }
    setState("saved");
    window.setTimeout(() => setState((s) => (s === "saved" ? "idle" : s)), 1500);
  };

  return (
    <label className={cn("relative flex items-center", className)}>
      {prefix ? (
        <span className="pointer-events-none absolute left-2 text-[11px] text-muted-foreground">
          {prefix}
        </span>
      ) : null}
      <input
        aria-label={label}
        title={`${label} — type and press Enter to save`}
        inputMode="numeric"
        value={text}
        disabled={state === "saving"}
        onChange={(e) => setText(e.target.value.replace(/[^\d]/g, ""))}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setText(String(value ?? 0));
            e.currentTarget.blur();
          }
        }}
        className={cn(
          "h-8 w-full rounded-md border border-slate-200 bg-white pr-6 text-sm font-semibold tabular-nums text-[#0B192C] outline-none transition",
          "hover:border-slate-300 focus:border-[#0052B4] focus:ring-2 focus:ring-[#0052B4]/20",
          prefix ? "pl-7" : "pl-2",
        )}
      />
      <span className="pointer-events-none absolute right-1.5">
        {state === "saving" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
        ) : state === "saved" ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : null}
      </span>
    </label>
  );
}

export const QUICK_AVAILABILITY: {
  value: NonNullable<QuickEditPatch["availability"]>;
  label: string;
}[] = [
  { value: "in_stock", label: "In stock" },
  { value: "on_demand", label: "On demand" },
  { value: "coming_soon", label: "Coming soon" },
  { value: "obsolete", label: "Discontinued" },
];

/** Stock status dropdown that saves as soon as it changes. */
export function QuickAvailabilitySelect({
  value,
  className,
  onSave,
}: {
  value: string;
  className?: string;
  onSave: (next: NonNullable<QuickEditPatch["availability"]>) => Promise<boolean>;
}) {
  const [current, setCurrent] = useState(value || "in_stock");
  const [saving, setSaving] = useState(false);
  useEffect(() => setCurrent(value || "in_stock"), [value]);

  return (
    <select
      aria-label="Stock status"
      title="Stock status — saves as soon as you pick"
      value={current}
      disabled={saving}
      onChange={async (e) => {
        const next = e.target.value as NonNullable<QuickEditPatch["availability"]>;
        const prev = current;
        setCurrent(next);
        setSaving(true);
        const ok = await onSave(next);
        setSaving(false);
        if (!ok) setCurrent(prev);
      }}
      className={cn(
        "h-8 rounded-md border border-slate-200 bg-white px-1.5 text-xs font-semibold outline-none hover:border-slate-300 focus:border-[#0052B4] focus:ring-2 focus:ring-[#0052B4]/20",
        current === "in_stock" && "text-emerald-700",
        current === "on_demand" && "text-sky-700",
        current === "coming_soon" && "text-amber-700",
        current === "obsolete" && "text-slate-500",
        className,
      )}
    >
      {QUICK_AVAILABILITY.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
