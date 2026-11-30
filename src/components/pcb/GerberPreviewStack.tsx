import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { normalizeLayerSvgViewBox, previewSvgDataUrl } from "@/lib/gerber-svg-display";

type LayerItem = { id: string; svg: string };

type Props = {
  layers: LayerItem[];
  viewBox?: string | null;
  rotationDeg?: number;
  className?: string;
  onLoad?: () => void;
  onImageError?: () => void;
};

/**
 * Multiple Gerber layer SVGs as stacked images — avoids merged-SVG id/mask bugs.
 */
export function GerberPreviewStack({
  layers,
  viewBox,
  rotationDeg = 0,
  className,
  onLoad,
  onImageError,
}: Props) {
  const items = useMemo(
    () =>
      layers.map((l) => ({
        id: l.id,
        src: previewSvgDataUrl(viewBox ? normalizeLayerSvgViewBox(l.svg, viewBox) : l.svg),
      })),
    [layers, viewBox],
  );

  if (!items.length) return null;

  const rotation =
    rotationDeg !== 0
      ? { transform: `rotate(${rotationDeg}deg)`, transformOrigin: "center center" as const }
      : undefined;

  return (
    <div
      className={cn("relative flex h-full w-full items-center justify-center", className)}
      style={rotation}
    >
      {items.map((l, i) => (
        <img
          key={l.id}
          src={l.src}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain"
          style={{ zIndex: i + 1 }}
          onLoad={i === items.length - 1 ? onLoad : undefined}
          onError={i === 0 ? onImageError : undefined}
        />
      ))}
    </div>
  );
}
