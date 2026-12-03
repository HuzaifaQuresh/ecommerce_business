import { useMemo, useState } from "react";
import type { BomRow } from "@/lib/bom-parse";
import type { CplRow } from "@/lib/cpl-parse";
import { chooseCplOffset, placeParts, svgFrame } from "@/lib/cpl-placement";
import { previewSvgDataUrl } from "@/lib/gerber-svg-display";
import { cn } from "@/lib/utils";

type Props = {
  topSvg: string | null;
  bottomSvg: string | null;
  cplRows: CplRow[];
  bomRows: BomRow[];
  className?: string;
};

type Side = "top" | "bottom";

/**
 * Shows every CPL part on the Gerber board preview (like JLC / Shanghai "component placement"):
 * position, rotation (tick = part's +X / pin-1 direction) and whether the part is in the BOM.
 */
export function CplPlacementPreview({ topSvg, bottomSvg, cplRows, bomRows, className }: Props) {
  const counts = useMemo(() => {
    const bottom = cplRows.filter((r) => r.side === "bottom").length;
    return { top: cplRows.length - bottom, bottom };
  }, [cplRows]);
  const [side, setSide] = useState<Side>(counts.top === 0 && counts.bottom > 0 ? "bottom" : "top");
  const [showLabels, setShowLabels] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);

  const svg = side === "top" ? topSvg : bottomSvg;
  const frame = useMemo(() => svgFrame(svg), [svg]);
  const topFrame = useMemo(() => svgFrame(topSvg ?? bottomSvg), [topSvg, bottomSvg]);
  const offset = useMemo(
    () => (topFrame ? chooseCplOffset(cplRows, topFrame) : { x: 0, y: 0 }),
    [cplRows, topFrame],
  );
  const placement = useMemo(
    () => (frame ? placeParts(cplRows, frame, side, offset) : null),
    [cplRows, frame, side, offset],
  );
  const imageUrl = useMemo(() => (svg ? previewSvgDataUrl(svg) : null), [svg]);

  const bomInfo = useMemo(() => {
    const map = new Map<string, { value: string; footprint: string; dnp: boolean }>();
    for (const r of bomRows) {
      for (const ref of r.refs) {
        map.set(ref.toUpperCase(), { value: r.value || r.mpn, footprint: r.footprint, dnp: r.dnp });
      }
    }
    return map;
  }, [bomRows]);

  if (!frame || !imageUrl || !placement) return null;

  // Marker size from the board size: readable on small and large boards.
  const boardMinMm = Math.min(frame.vw, frame.vh) / frame.unitsPerMm;
  const sizeMm = Math.min(2.4, Math.max(0.7, boardMinMm / 22));
  const s = sizeMm * frame.unitsPerMm;
  const hasBom = bomRows.length > 0;
  const selectedPart = placement.parts.find((p) => p.row.designator === selected) ?? null;
  const selectedInfo = selectedPart ? bomInfo.get(selectedPart.row.designator.toUpperCase()) : null;

  return (
    <div className={cn("mt-3 rounded-lg border border-slate-200 bg-white p-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-800">Component placement preview</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["top", "bottom"] as const).map((sd) => (
            <button
              key={sd}
              type="button"
              onClick={() => {
                setSide(sd);
                setSelected(null);
              }}
              disabled={sd === "bottom" ? !bottomSvg : !topSvg}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition disabled:opacity-40",
                side === sd
                  ? "border-[#0052B4] bg-[#0052B4] text-white"
                  : "border-slate-300 text-slate-600 hover:border-[#0052B4]",
              )}
            >
              {sd === "top" ? "Top" : "Bottom"} ({sd === "top" ? counts.top : counts.bottom})
            </button>
          ))}
          <label className="ml-1 inline-flex items-center gap-1 text-[11px] text-slate-600">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
              className="h-3 w-3"
            />
            Names
          </label>
        </div>
      </div>

      <div className="mt-2 overflow-hidden rounded-md bg-[#eef0f3] p-2">
        <svg
          viewBox={`${frame.vx - s * 2} ${frame.vy - s * 2} ${frame.vw + s * 4} ${frame.vh + s * 4}`}
          className="mx-auto block h-auto max-h-[420px] w-full"
          role="img"
          aria-label={`${side === "top" ? "Top" : "Bottom"} side component placement`}
        >
          <image
            href={imageUrl}
            x={frame.vx}
            y={frame.vy}
            width={frame.vw}
            height={frame.vh}
            preserveAspectRatio="none"
          />
          {placement.parts.map((p) => {
            const ref = p.row.designator.toUpperCase();
            const info = bomInfo.get(ref);
            const dnp = p.row.dnp || info?.dnp;
            const missing = hasBom && !info;
            const isSel = selected === p.row.designator;
            const fill = dnp ? "#94a3b8" : missing || !p.inside ? "#ef4444" : "#facc15";
            return (
              <g
                key={`${p.row.designator}-${p.sx}-${p.sy}`}
                transform={`translate(${p.sx} ${p.sy})`}
                onClick={() => setSelected(isSel ? null : p.row.designator)}
                className="cursor-pointer"
              >
                <title>
                  {`${p.row.designator}${info?.value ? ` · ${info.value}` : ""} — X ${p.row.xMm.toFixed(2)} mm, Y ${p.row.yMm.toFixed(2)} mm, ${p.row.rotation}°`}
                </title>
                <g transform={`rotate(${p.screenRotation})`}>
                  <rect
                    x={-s}
                    y={-s / 2}
                    width={s * 2}
                    height={s}
                    rx={s * 0.15}
                    fill={fill}
                    fillOpacity={dnp ? 0.35 : 0.8}
                    stroke={isSel ? "#0052B4" : "#1e293b"}
                    strokeWidth={isSel ? s * 0.25 : s * 0.08}
                    strokeDasharray={dnp ? `${s * 0.3} ${s * 0.2}` : undefined}
                  />
                  {/* Orientation mark: the part's +X / pin-1 end */}
                  <circle cx={s * 0.65} cy={0} r={s * 0.2} fill="#1e293b" />
                </g>
                {showLabels ? (
                  <text
                    y={-s * 0.9}
                    textAnchor="middle"
                    fontSize={s * 0.95}
                    fontWeight={600}
                    fill="#ffffff"
                    stroke="#0f172a"
                    strokeWidth={s * 0.18}
                    paintOrder="stroke"
                    style={{ pointerEvents: "none" }}
                  >
                    {p.row.designator}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>

      {selectedPart ? (
        <p className="mt-2 rounded bg-blue-50 px-2 py-1 text-[11px] text-slate-700">
          <span className="font-semibold">{selectedPart.row.designator}</span>
          {selectedInfo?.value ? ` · ${selectedInfo.value}` : ""}
          {selectedInfo?.footprint ? ` · ${selectedInfo.footprint}` : ""} — X{" "}
          {selectedPart.row.xMm.toFixed(2)} mm, Y {selectedPart.row.yMm.toFixed(2)} mm, rotation{" "}
          {selectedPart.row.rotation}°, {side}
          {hasBom && !selectedInfo ? " · not in BOM" : ""}
        </p>
      ) : null}

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-3 rounded-sm bg-yellow-400" /> Placed
          {hasBom ? " · in BOM" : ""}
        </span>
        {hasBom ? (
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-3 rounded-sm bg-red-500" /> Not in BOM / off board
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-3 rounded-sm border border-dashed border-slate-500 bg-slate-300" />{" "}
          Do not place
        </span>
        <span>● dot = part direction (rotation). Tap a part for details.</span>
      </div>

      {placement.outside.length ? (
        <p className="mt-1 text-[11px] text-amber-800">
          {placement.outside.length} part(s) fall outside the board outline:{" "}
          {placement.outside.slice(0, 8).join(", ")}
          {placement.outside.length > 8 ? "…" : ""}. Check the CPL origin / units.
        </p>
      ) : null}
      {placement.shifted ? (
        <p className="mt-1 text-[10px] text-slate-500">
          Positions are measured from the board corner — aligned to the board automatically.
        </p>
      ) : null}
    </div>
  );
}
