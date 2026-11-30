import type { GerberAnalysis, GerberLayerPreview } from "@/lib/gerber-analyze";

const TYPE_Z: Record<string, number> = {
  copper: 20,
  soldermask: 40,
  paste: 45,
  silkscreen: 60,
  outline: 80,
  drill: 70,
};

/** Shared viewBox for stacking single-layer SVGs (KiCad / JLC uploads). */
export function primaryGerberViewBox(analysis: GerberAnalysis): string | null {
  const fromStackup = analysis.topSvg?.match(/viewBox=["']([^"']+)["']/i)?.[1];
  if (fromStackup) return fromStackup;
  const copper =
    analysis.layerPreviews?.find((l) => l.type === "copper" && l.side === "top") ??
    analysis.layerPreviews?.find((l) => l.type === "copper");
  const fromLayer = copper?.svg.match(/viewBox=["']([^"']+)["']/i)?.[1];
  return fromLayer ?? null;
}

export function sortLayersForStack(layers: GerberLayerPreview[]): GerberLayerPreview[] {
  return [...layers].sort((a, b) => {
    const za = TYPE_Z[a.type] ?? 50;
    const zb = TYPE_Z[b.type] ?? 50;
    if (za !== zb) return za - zb;
    return a.fileName.localeCompare(b.fileName);
  });
}

export function fabViewLayers(analysis: GerberAnalysis, side: "top" | "bottom"): GerberLayerPreview[] {
  const list = analysis.layerPreviews ?? [];
  const filtered = list.filter((l) => {
    if (l.type === "outline" || l.type === "drill") return true;
    if (side === "top") return l.side === "top" || l.side === "all";
    return l.side === "bottom" || l.side === "all";
  });
  return sortLayersForStack(filtered);
}

export function pickLayersForView(input: {
  analysis: GerberAnalysis;
  viewMode: "stackup" | "layers";
  side: "top" | "bottom";
  visibleIds: Set<string>;
  stackupSvg: string | null;
}): { mode: "stackup" | "layers"; items: { id: string; svg: string }[] } {
  if (input.viewMode === "stackup" && input.stackupSvg) {
    return { mode: "stackup", items: [{ id: "__stackup", svg: input.stackupSvg }] };
  }
  const pool =
    input.viewMode === "layers"
      ? (input.analysis.layerPreviews ?? []).filter((l) => input.visibleIds.has(l.id))
      : fabViewLayers(input.analysis, input.side);
  return {
    mode: "layers",
    items: sortLayersForStack(pool).map((l) => ({ id: l.id, svg: l.svg })),
  };
}