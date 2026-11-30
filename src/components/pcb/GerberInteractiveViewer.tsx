import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GerberAnalysis, GerberLayerPreview } from "@/lib/gerber-analyze";
import { patchStackupSvgUseRefs, svgHasDrawableContent } from "@/lib/gerber-svg-display";
import {
  fabViewLayers,
  pickLayersForView,
  primaryGerberViewBox,
} from "@/lib/gerber-preview-layers";
import { cn } from "@/lib/utils";
import { GerberPreviewStack } from "@/components/pcb/GerberPreviewStack";
import { Maximize2, Minimize2, Minus, Plus, RotateCcw, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type ViewMode = "stackup" | "layers";

export type CplPlacementMarker = {
  designator: string;
  xMm: number;
  yMm: number;
  rotation?: number;
  side?: "top" | "bottom" | "unknown";
};

type Props = {
  analysis: GerberAnalysis;
  placements?: CplPlacementMarker[];
  showPlacements?: boolean;
  className?: string;
};

export function GerberInteractiveViewer({
  analysis,
  placements,
  showPlacements = true,
  className,
}: Props) {
  const [viewMode, setViewMode] = useState<ViewMode>("stackup");
  const [stackupRasterOk, setStackupRasterOk] = useState(true);
  const [side, setSide] = useState<"top" | "bottom">("top");
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [visibleLayers, setVisibleLayers] = useState<Set<string>>(
    () => new Set(fabViewLayers(analysis, "top").map((l) => l.id)),
  );
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const shellRef = useRef<HTMLDivElement>(null);

  const layerGroups = useMemo(() => groupLayersForList(analysis.layerPreviews ?? []), [analysis.layerPreviews]);
  const layerList = useMemo(() => layerGroups.flatMap((g) => g.items.map((i) => i.layer)), [layerGroups]);

  const hasStackupPreview = useMemo(
    () => svgHasDrawableContent(analysis.topSvg) || svgHasDrawableContent(analysis.bottomSvg),
    [analysis.topSvg, analysis.bottomSvg],
  );

  useEffect(() => {
    setStackupRasterOk(true);
    setVisibleLayers(new Set(fabViewLayers(analysis, side).map((l) => l.id)));
  }, [analysis.fileName, side, analysis.layerPreviews, analysis.topSvg]);

  useEffect(() => {
    setViewMode(hasStackupPreview ? "stackup" : "layers");
  }, [hasStackupPreview, analysis.fileName]);

  const stackupSvg = useMemo(() => {
    const raw = side === "top" ? analysis.topSvg : analysis.bottomSvg;
    return svgHasDrawableContent(raw) ? patchStackupSvgUseRefs(raw!) : null;
  }, [analysis.topSvg, analysis.bottomSvg, side]);

  const sharedViewBox = useMemo(() => primaryGerberViewBox(analysis), [analysis]);

  const previewLayers = useMemo(() => {
    const useStackup = viewMode === "stackup" && stackupRasterOk && stackupSvg;
    return pickLayersForView({
      analysis,
      viewMode: useStackup ? "stackup" : "layers",
      side,
      visibleIds: visibleLayers,
      stackupSvg,
    });
  }, [analysis, viewMode, stackupRasterOk, stackupSvg, side, visibleLayers]);

  const previewKey = previewLayers.items.map((i) => i.id).join("|");

  /** Explicit pixel box matching the board's aspect ratio, so stacked layer images never collapse. */
  const stageSize = useMemo(() => {
    const vb =
      (previewLayers.mode === "stackup" ? previewLayers.items[0]?.svg : null)?.match(
        /viewBox=["']([^"']+)["']/i,
      )?.[1] ?? sharedViewBox;
    const parts =
      vb
        ?.trim()
        .split(/[\s,]+/)
        .map(Number) ?? [];
    let ratio = parts.length >= 4 && parts[2] > 0 && parts[3] > 0 ? parts[2] / parts[3] : 0;
    if (!(ratio > 0))
      ratio =
        analysis.lengthMm > 0 && analysis.widthMm > 0
          ? analysis.lengthMm / analysis.widthMm
          : 4 / 3;
    const maxW = fullscreen ? 900 : 560;
    const maxH = fullscreen ? 600 : 360;
    return ratio >= maxW / maxH
      ? { w: maxW, h: Math.round(maxW / ratio) }
      : { w: Math.round(maxH * ratio), h: maxH };
  }, [previewLayers, sharedViewBox, analysis.lengthMm, analysis.widthMm, fullscreen]);
  const hasPreview = previewLayers.items.length > 0;

  const onStackRenderFail = useCallback(() => {
    if (viewMode === "stackup") {
      setStackupRasterOk(false);
      setViewMode("layers");
      setVisibleLayers(new Set(fabViewLayers(analysis, side).map((l) => l.id)));
    }
  }, [analysis, side, viewMode]);

  const fitToShell = useCallback(() => {
    const shell = shellRef.current;
    if (!shell || !hasPreview) return;
    const pad = 16;
    const cw = shell.clientWidth - pad;
    const ch = shell.clientHeight - pad;
    const inner = shell.querySelector("[data-gerber-stage]") as HTMLElement | null;
    const iw = inner?.offsetWidth || cw;
    const ih = inner?.offsetHeight || ch;
    if (!(iw > 0) || !(ih > 0)) return;
    const fit = Math.min(cw / iw, ch / ih, 1);
    setScale(Math.max(0.35, Math.round(fit * 100) / 100));
    setPan({ x: 0, y: 0 });
  }, [hasPreview]);

  useEffect(() => {
    if (!hasPreview) return;
    setPan({ x: 0, y: 0 });
    setScale(1);
    const t = requestAnimationFrame(() => fitToShell());
    return () => cancelAnimationFrame(t);
  }, [previewKey, hasPreview, fitToShell, stageSize.w, stageSize.h]);

  const visiblePlacements = useMemo(() => {
    if (!showPlacements || !placements?.length) return [];
    const len = analysis.lengthMm;
    const wid = analysis.widthMm;
    if (!(len > 0) || !(wid > 0)) return [];
    return placements.filter((p) => {
      if (viewMode === "stackup" && side === "bottom" && p.side === "top") return false;
      if (viewMode === "stackup" && side === "top" && p.side === "bottom") return false;
      return Number.isFinite(p.xMm) && Number.isFinite(p.yMm);
    });
  }, [showPlacements, placements, analysis.lengthMm, analysis.widthMm, viewMode, side]);

  const toggleLayer = (layer: GerberLayerPreview) => {
    setVisibleLayers((prev) => {
      const next = new Set(prev);
      if (next.has(layer.id)) next.delete(layer.id);
      else next.add(layer.id);
      return next;
    });
    setViewMode("layers");
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!hasPreview) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    setPan({
      x: dragStart.current.panX + (e.clientX - dragStart.current.x),
      y: dragStart.current.panY + (e.clientY - dragStart.current.y),
    });
  };

  const onPointerUp = () => setDragging(false);

  const onWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setScale((s) => Math.min(6, Math.max(0.35, Math.round((s + delta) * 100) / 100)));
  }, []);

  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onWheel]);

  const resetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
    setRotationDeg(0);
  };

  // Label the edges as they appear on screen (portrait boards are taller than wide).
  const longMm = Math.max(analysis.lengthMm, analysis.widthMm);
  const shortMm = Math.min(analysis.lengthMm, analysis.widthMm);
  const quarterTurn = (rotationDeg / 90) % 2 === 1;
  const landscape = stageSize.w >= stageSize.h !== quarterTurn;
  const horizontalMm = landscape ? longMm : shortMm;
  const verticalMm = landscape ? shortMm : longMm;

  if (!hasStackupPreview && !layerList.length) return null;

  const metrics = (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-600">
      <span>
        <strong className="text-slate-800">W:</strong> {analysis.widthMm} mm
      </span>
      <span>
        <strong className="text-slate-800">L:</strong> {analysis.lengthMm} mm
      </span>
      <span>
        <strong className="text-slate-800">Area:</strong> {analysis.boardAreaMm2.toLocaleString()}{" "}
        mm²
      </span>
      {analysis.drillHoleCount > 0 ? (
        <span>
          <strong className="text-slate-800">Drills:</strong> {analysis.drillHoleCount}
          {analysis.drillToolCount > 0 ? ` (${analysis.drillToolCount} tools)` : ""}
        </span>
      ) : null}
    </div>
  );

  const viewer = (
    <div
      className={cn(
        "relative overflow-hidden rounded-md bg-[#b8bcc4]",
        fullscreen
          ? "min-h-[min(72vh,640px)] max-h-[85vh]"
          : "aspect-[4/3] w-full max-h-[min(52vw,420px)] min-h-[240px] sm:max-h-[480px]",
      )}
    >
      <div className="pointer-events-none absolute left-0 right-0 top-2 z-10 flex justify-center">
        <span className="rounded bg-black/40 px-2 py-0.5 text-[10px] font-medium text-white/90">
          {horizontalMm} mm
        </span>
      </div>
      <div className="pointer-events-none absolute bottom-2 left-2 top-2 z-10 flex items-center">
        <span
          className="rounded bg-black/40 px-1.5 py-2 text-[10px] font-medium text-white/90 [writing-mode:vertical-rl]"
          style={{ transform: "rotate(180deg)" }}
        >
          {verticalMm} mm
        </span>
      </div>

      <div
        ref={shellRef}
        className={cn(
          "flex h-full w-full cursor-grab items-center justify-center touch-none p-2",
          dragging && "cursor-grabbing",
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        {hasPreview ? (
          <div
            className="relative flex max-h-full max-w-full items-center justify-center"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
              transformOrigin: "center center",
            }}
          >
            <div
              data-gerber-stage
              className="relative shrink-0 drop-shadow-[0_6px_14px_rgba(15,23,42,0.35)]"
              style={{ width: stageSize.w, height: stageSize.h }}
            >
              <GerberPreviewStack
                layers={previewLayers.items}
                viewBox={previewLayers.mode === "layers" ? sharedViewBox : null}
                rotationDeg={rotationDeg}
                className="h-full w-full"
                onLoad={fitToShell}
                onImageError={previewLayers.mode === "stackup" ? onStackRenderFail : undefined}
              />
            </div>
            {visiblePlacements.length > 0 ? (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {visiblePlacements.map((p) => {
                  const leftPct = (p.xMm / analysis.lengthMm) * 100;
                  const topPct = ((analysis.widthMm - p.yMm) / analysis.widthMm) * 100;
                  if (leftPct < -5 || leftPct > 105 || topPct < -5 || topPct > 105) return null;
                  return (
                    <span
                      key={`${p.designator}-${p.xMm}-${p.yMm}`}
                      title={`${p.designator} (${p.xMm.toFixed(2)}, ${p.yMm.toFixed(2)} mm)`}
                      className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ff6b35] shadow-[0_0_0_1px_rgba(255,255,255,0.9)]"
                      style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    />
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="px-4 text-center text-xs text-slate-700">
            <p>Preview is loading layer data…</p>
            <p className="mt-1 text-[10px] text-slate-500">
              Toggle layers on the right or switch to Stackup view.
            </p>
            {!hasStackupPreview && layerList.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-3 h-8 text-[11px]"
                onClick={() => setViewMode("layers")}
              >
                Show layer preview
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      id="pcb-gerber-preview"
      className={cn(
        "overflow-hidden rounded-lg border border-slate-200/90 bg-[#e8eaed]",
        fullscreen && "fixed inset-4 z-[80] flex flex-col shadow-2xl",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/80 px-3 py-2">
        {metrics}
        <div className="flex flex-wrap items-center gap-1">
          {placements?.length ? (
            <span className="text-[9px] text-slate-500 pr-1">
              {showPlacements ? `${visiblePlacements.length} placements` : "Placements hidden"}
            </span>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant={viewMode === "stackup" ? "default" : "outline"}
            className="h-7 text-[10px]"
            disabled={!hasStackupPreview}
            onClick={() => {
              setStackupRasterOk(true);
              setViewMode("stackup");
            }}
          >
            Stackup
          </Button>
          <Button
            type="button"
            size="sm"
            variant={viewMode === "layers" ? "default" : "outline"}
            className="h-7 text-[10px]"
            onClick={() => setViewMode("layers")}
          >
            Layers
          </Button>
          <div
            role="group"
            aria-label="Board side"
            className="ml-1 inline-flex overflow-hidden rounded-md border border-slate-300"
          >
            {(["top", "bottom"] as const).map((sd) => (
              <button
                key={sd}
                type="button"
                aria-pressed={side === sd}
                onClick={() => {
                  setSide(sd);
                  setVisibleLayers(new Set(fabViewLayers(analysis, sd).map((l) => l.id)));
                  if (hasStackupPreview) {
                    setStackupRasterOk(true);
                    setViewMode("stackup");
                  }
                }}
                className={cn(
                  "h-7 px-3 text-[11px] font-semibold transition",
                  side === sd ? "bg-[#0B192C] text-white" : "bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {sd === "top" ? "Front side" : "Back side"}
              </button>
            ))}
          </div>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-7 w-7"
            onClick={() => setScale((s) => Math.min(6, s + 0.2))}
            aria-label="Zoom in"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-7 w-7"
            onClick={() => setScale((s) => Math.max(0.35, s - 0.2))}
            aria-label="Zoom out"
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2 text-[10px]"
            onClick={fitToShell}
          >
            Fit
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-7 w-7"
            onClick={() => setRotationDeg((r) => (r + 90) % 360)}
            aria-label="Rotate 90 degrees"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-7 w-7"
            onClick={resetView}
            aria-label="Reset view"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-7 w-7"
            onClick={() => setFullscreen((f) => !f)}
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
          >
            {fullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "grid gap-0",
          layerList.length ? "lg:grid-cols-[minmax(0,1fr)_270px]" : "grid-cols-1",
        )}
      >
        <div className="min-w-0 p-3 sm:p-4">{viewer}</div>
        {layerList.length ? (
          <div className="max-h-[460px] overflow-y-auto overflow-x-hidden border-t border-slate-200/80 bg-white p-3 lg:border-t-0 lg:border-l">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-bold text-[#0B192C]">Layers ({layerList.length})</p>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-[#0052B4]/50"
                  onClick={() => {
                    setVisibleLayers(new Set(layerList.map((l) => l.id)));
                    setViewMode("layers");
                  }}
                >
                  All
                </button>
                <button
                  type="button"
                  className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-[#0052B4]/50"
                  onClick={() => {
                    setVisibleLayers(new Set());
                    setViewMode("layers");
                  }}
                >
                  None
                </button>
              </div>
            </div>
            <div className="space-y-3">
              {layerGroups.map((group) => (
                <div key={group.title}>
                  <p className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    {group.title}
                  </p>
                  <ul className="space-y-1">
                    {group.items.map(({ layer, name }) => {
                      const on = visibleLayers.has(layer.id);
                      return (
                        <li key={layer.id}>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={on}
                            onClick={() => toggleLayer(layer)}
                            title={layer.fileName}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left transition",
                              on
                                ? "border-[#0052B4]/40 bg-[#F0F7FF]"
                                : "border-slate-200 bg-white opacity-70 hover:opacity-100",
                            )}
                          >
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-sm border border-black/15"
                              style={{ background: LAYER_SWATCH[layer.type] ?? "#cbd5e1" }}
                              aria-hidden
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block text-[12px] font-semibold leading-tight text-slate-800">
                                {name}
                              </span>
                              <span className="block break-all font-mono text-[9.5px] leading-snug text-slate-400">
                                {layer.fileName}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "shrink-0 text-[10px] font-bold",
                                on ? "text-[#0052B4]" : "text-slate-400",
                              )}
                            >
                              {on ? "ON" : "OFF"}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const LAYER_SWATCH: Record<string, string> = {
  copper: "#c8a24a",
  soldermask: "#1f6b3a",
  silkscreen: "#f8fafc",
  paste: "#94a3b8",
  outline: "#111827",
  drill: "#ea580c",
};

const TYPE_NAME: Record<string, string> = {
  copper: "copper",
  soldermask: "solder mask",
  silkscreen: "silkscreen",
  paste: "paste",
};

/** Number in an inner-layer file name: In1_Cu, .G1, .g2, Inner1 … */
function innerIndexHint(fileName: string): number {
  const m =
    fileName.match(/in(\d+)[_.-]?cu/i) ?? fileName.match(/\.g(\d+)$/i) ?? fileName.match(/inner(\d+)/i);
  return m ? Number(m[1]) : 999;
}

type LayerGroup = { title: string; items: { layer: GerberLayerPreview; name: string }[] };

/** Physical stack order: front side, inner copper, back side, then outline / drills. */
function groupLayersForList(layers: GerberLayerPreview[]): LayerGroup[] {
  const sideOrder = ["silkscreen", "soldermask", "paste", "copper"];
  const isMech = (l: GerberLayerPreview) => l.type === "outline" || l.type === "drill";
  const top = layers
    .filter((l) => l.side === "top" && !isMech(l))
    .sort((a, b) => sideOrder.indexOf(a.type) - sideOrder.indexOf(b.type));
  const inner = layers
    .filter((l) => l.side === "inner" && !isMech(l))
    .sort(
      (a, b) =>
        innerIndexHint(a.fileName) - innerIndexHint(b.fileName) || a.fileName.localeCompare(b.fileName),
    );
  const bottom = layers
    .filter((l) => l.side === "bottom" && !isMech(l))
    .sort((a, b) => sideOrder.indexOf(b.type) - sideOrder.indexOf(a.type));
  const used = new Set([...top, ...inner, ...bottom].map((l) => l.id));
  const rest = layers.filter((l) => !used.has(l.id));

  const groups: LayerGroup[] = [
    {
      title: "Front (top) side",
      items: top.map((l) => ({ layer: l, name: `Top ${TYPE_NAME[l.type] ?? l.type}` })),
    },
    { title: "Inner layers", items: inner.map((l, i) => ({ layer: l, name: `Inner copper ${i + 1}` })) },
    {
      title: "Back (bottom) side",
      items: bottom.map((l) => ({ layer: l, name: `Bottom ${TYPE_NAME[l.type] ?? l.type}` })),
    },
    {
      title: "Board & holes",
      items: rest.map((l) => ({
        layer: l,
        name: l.type === "outline" ? "Board outline" : l.type === "drill" ? "Drill holes" : l.label || l.type,
      })),
    },
  ];
  return groups.filter((g) => g.items.length);
}
