import { useMemo } from "react";
import { svgHasDrawableContent, svgToPreviewUrl } from "@/lib/gerber-svg-display";
import { cn } from "@/lib/utils";

type Props = {
  topSvg: string | null;
  bottomSvg: string | null;
  className?: string;
};

/** JLC / Shanghai-style dual preview */
export function GerberPreviewPanels({ topSvg, bottomSvg, className }: Props) {
  const topUrl = useMemo(
    () => (svgHasDrawableContent(topSvg) ? svgToPreviewUrl(topSvg!) : null),
    [topSvg],
  );
  const bottomUrl = useMemo(
    () => (svgHasDrawableContent(bottomSvg) ? svgToPreviewUrl(bottomSvg!) : null),
    [bottomSvg],
  );

  if (!topUrl && !bottomUrl) return null;

  const panels = [
    topUrl ? { label: "Front", url: topUrl } : null,
    bottomUrl ? { label: "Back", url: bottomUrl } : null,
  ].filter(Boolean) as { label: string; url: string }[];

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-slate-200/90 bg-[#e8eaed]",
        className,
      )}
    >
      <div
        className={cn(
          "grid gap-px bg-slate-300/80 p-px",
          panels.length > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1",
        )}
      >
        {panels.map((panel) => (
          <div
            key={panel.label}
            className="flex flex-col items-stretch bg-[#e8eaed] p-3 sm:p-4"
          >
            <div className="relative flex min-h-[200px] sm:min-h-[260px] items-center justify-center overflow-hidden rounded-sm bg-[#0f3d24]">
              <img
                src={panel.url}
                alt={`${panel.label} side PCB preview`}
                className="gerber-preview max-h-[240px] w-full object-contain sm:max-h-[300px]"
                decoding="async"
              />
            </div>
            <span className="mt-2 text-center text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              {panel.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}