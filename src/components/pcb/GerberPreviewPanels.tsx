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
    <div className={cn("rounded-lg bg-[#eef0f3] px-3 py-4 sm:px-6 sm:py-5", className)}>
      <div className={cn("grid gap-4 sm:gap-8", panels.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
        {panels.map((panel) => (
          <figure key={panel.label} className="m-0 flex flex-col items-center">
            <div className="flex w-full items-center justify-center">
              <img
                src={panel.url}
                alt={`${panel.label} side PCB preview`}
                className="gerber-preview h-auto max-h-[180px] w-auto max-w-full object-contain drop-shadow-md sm:max-h-[280px]"
                decoding="async"
              />
            </div>
            <figcaption className="mt-2 text-[11px] font-medium text-slate-500">
              {panel.label} side
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}