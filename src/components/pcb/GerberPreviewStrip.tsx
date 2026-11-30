import { useMemo } from "react";
import type { GerberAnalysis } from "@/lib/gerber-analyze";
import { fabViewLayers, primaryGerberViewBox } from "@/lib/gerber-preview-layers";
import { patchStackupSvgUseRefs, svgHasDrawableContent } from "@/lib/gerber-svg-display";
import { cn } from "@/lib/utils";
import { GerberPreviewStack } from "@/components/pcb/GerberPreviewStack";

type Props = {
  analysis: GerberAnalysis;
  className?: string;
};

/** Compact board preview for submit review. */
export function GerberPreviewStrip({ analysis, className }: Props) {
  const layers = useMemo(() => {
    if (svgHasDrawableContent(analysis.topSvg)) {
      return [{ id: "__stackup", svg: patchStackupSvgUseRefs(analysis.topSvg!) }];
    }
    return fabViewLayers(analysis, "top").map((l) => ({ id: l.id, svg: l.svg }));
  }, [analysis]);

  const viewBox = useMemo(() => primaryGerberViewBox(analysis), [analysis]);

  if (!layers.length) return null;

  return (
    <div
      id="pcb-gerber-preview-strip"
      className={cn("overflow-hidden rounded-lg border border-slate-200/90 bg-[#b8bcc4]", className)}
    >
      <div className="border-b border-slate-300/50 bg-white/60 px-2 py-1 text-[10px] font-semibold text-slate-800">
        Your board · {analysis.widthMm}×{analysis.lengthMm} mm · {analysis.layerCount}L
      </div>
      <div className="flex h-28 w-full items-center justify-center p-1.5 sm:h-32">
        <GerberPreviewStack
          layers={layers}
          viewBox={layers.length > 1 ? viewBox : null}
          className="h-full w-full"
        />
      </div>
    </div>
  );
}