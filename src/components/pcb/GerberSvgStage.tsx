import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { previewSvgDataUrl, svgViewBoxAspect } from "@/lib/gerber-svg-display";

type Props = {
  svg: string;
  className?: string;
  rotationDeg?: number;
};

/**
 * Rasterized SVG preview — pcb-stackup masks / &lt;use&gt; / currentColor work reliably as
 * a data-URL image, not inline DOM.
 */
export function GerberSvgStage({ svg, className, rotationDeg = 0 }: Props) {
  const src = useMemo(() => previewSvgDataUrl(svg), [svg]);
  const aspect = useMemo(() => svgViewBoxAspect(svg), [svg]);

  return (
    <img
      src={src}
      alt="PCB preview"
      draggable={false}
      className={cn("block max-h-full max-w-full object-contain", className)}
      style={{
        aspectRatio: aspect ? `${aspect.w} / ${aspect.h}` : undefined,
        transform: rotationDeg ? `rotate(${rotationDeg}deg)` : undefined,
        transformOrigin: "center center",
      }}
    />
  );
}