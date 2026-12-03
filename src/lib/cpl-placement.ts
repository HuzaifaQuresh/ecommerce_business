/**
 * Map CPL (pick & place) positions onto the Gerber board preview SVG.
 *
 * The preview SVGs come from pcb-stackup:
 *   <svg viewBox="vx vy vw vh" width="61mm" ...>
 *     <g transform="translate(0, 2*vy+vh) scale(1,-1)">          (Gerber Y-up → screen Y-down)
 *       [bottom only] <g transform="translate(2*vx+vw, 0) scale(-1,1)">  (seen from below)
 * so a CPL point (x mm, y mm) in Gerber coordinates lands at
 *   sx = x·u (mirrored on the bottom: 2·vx + vw − x·u),  sy = 2·vy + vh − y·u
 * where u = SVG units per millimetre (from the width attribute).
 */
import type { CplRow } from "@/lib/cpl-parse";

export type SvgFrame = {
  vx: number;
  vy: number;
  vw: number;
  vh: number;
  /** SVG user units per millimetre. */
  unitsPerMm: number;
  /** Bottom view drawn mirrored (as seen from underneath). */
  mirrored: boolean;
};

export type PlacedPart = {
  row: CplRow;
  /** Centre in SVG user units. */
  sx: number;
  sy: number;
  /** Clockwise screen rotation in degrees for the part's local +X axis. */
  screenRotation: number;
  inside: boolean;
};

export type PlacementResult = {
  parts: PlacedPart[];
  /** Designators that fall outside the board outline. */
  outside: string[];
  /** CPL was relative to the board corner, not the Gerber origin — shifted to fit. */
  shifted: boolean;
};

export function svgFrame(svg: string | null | undefined): SvgFrame | null {
  if (!svg) return null;
  const open = svg.match(/<svg\b[^>]*>/i)?.[0];
  if (!open) return null;
  const vb = open.match(/viewBox=["']([^"']+)["']/i)?.[1];
  if (!vb) return null;
  const [vx, vy, vw, vh] = vb.split(/[\s,]+/).map(Number);
  if (![vx, vy, vw, vh].every(Number.isFinite) || vw <= 0 || vh <= 0) return null;
  const width = open.match(/\swidth=["']([\d.]+)\s*(mm|in)["']/i);
  if (!width) return null;
  const widthMm = Number(width[1]) * (width[2].toLowerCase() === "in" ? 25.4 : 1);
  if (!(widthMm > 0)) return null;
  return {
    vx,
    vy,
    vw,
    vh,
    unitsPerMm: vw / widthMm,
    mirrored: /scale\(\s*-1\s*,\s*1\s*\)/.test(svg),
  };
}

function isInside(frame: SvgFrame, sx: number, sy: number): boolean {
  const mx = frame.vw * 0.02;
  const my = frame.vh * 0.02;
  return (
    sx >= frame.vx - mx &&
    sx <= frame.vx + frame.vw + mx &&
    sy >= frame.vy - my &&
    sy <= frame.vy + frame.vh + my
  );
}

function project(frame: SvgFrame, xMm: number, yMm: number, offsetMm: { x: number; y: number }) {
  const u = frame.unitsPerMm;
  let sx = (xMm + offsetMm.x) * u;
  const sy = 2 * frame.vy + frame.vh - (yMm + offsetMm.y) * u;
  if (frame.mirrored) sx = 2 * frame.vx + frame.vw - sx;
  return { sx, sy };
}

/**
 * Decide whether CPL coordinates use the Gerber origin (usual) or the board's lower-left corner
 * (some CAD exports). Uses every valid row so top and bottom views stay consistent.
 */
export function chooseCplOffset(rows: CplRow[], frame: SvgFrame): { x: number; y: number } {
  const valid = rows.filter((r) => r.coordValid);
  if (!valid.length) return { x: 0, y: 0 };
  const flat = { ...frame, mirrored: false };
  const score = (off: { x: number; y: number }) =>
    valid.filter((r) => {
      const p = project(flat, r.xMm, r.yMm, off);
      return isInside(flat, p.sx, p.sy);
    }).length;
  const none = { x: 0, y: 0 };
  const corner = { x: frame.vx / frame.unitsPerMm, y: frame.vy / frame.unitsPerMm };
  return score(corner) > score(none) ? corner : none;
}

export function placeParts(
  rows: CplRow[],
  frame: SvgFrame,
  side: "top" | "bottom",
  offsetMm: { x: number; y: number } = { x: 0, y: 0 },
): PlacementResult {
  const parts: PlacedPart[] = [];
  const outside: string[] = [];
  for (const row of rows) {
    if (!row.coordValid) continue;
    const rowSide = row.side === "bottom" ? "bottom" : "top";
    if (rowSide !== side) continue;
    const { sx, sy } = project(frame, row.xMm, row.yMm, offsetMm);
    const inside = isInside(frame, sx, sy);
    if (!inside) outside.push(row.designator);
    // Y is flipped on screen, so CCW board rotation turns clockwise; the mirror adds 180°.
    const screenRotation = frame.mirrored ? 180 + row.rotation : -row.rotation;
    parts.push({ row, sx, sy, screenRotation, inside });
  }
  return { parts, outside, shifted: offsetMm.x !== 0 || offsetMm.y !== 0 };
}

/** Position as a fraction of the (top-view) board image: 0..1 left→right and top→bottom. */
export function boardFraction(
  row: CplRow,
  topFrame: SvgFrame,
  offsetMm: { x: number; y: number } = { x: 0, y: 0 },
): { fx: number; fy: number } {
  const { sx, sy } = project({ ...topFrame, mirrored: false }, row.xMm, row.yMm, offsetMm);
  return { fx: (sx - topFrame.vx) / topFrame.vw, fy: (sy - topFrame.vy) / topFrame.vh };
}

export type PartBox = {
  /** Body size in mm along the part's own X, Y and height. */
  l: number;
  w: number;
  h: number;
  color: number;
};

const IMPERIAL_CHIP: Record<string, [number, number]> = {
  "0201": [0.6, 0.3],
  "0402": [1.0, 0.5],
  "0603": [1.6, 0.8],
  "0805": [2.0, 1.25],
  "1206": [3.2, 1.6],
  "1210": [3.2, 2.5],
  "2010": [5.0, 2.5],
  "2512": [6.4, 3.2],
};

/**
 * Rough 3D body for a part, from its footprint name (IPC names like CAPC1608X87, RESC1608X50,
 * SOD3715X135N; chip codes like 0603 / C0402) and designator prefix. Good enough for a preview.
 */
export function partBoxMm(designator: string, footprint = ""): PartBox {
  const prefix = (designator.match(/^[A-Za-z]+/)?.[0] ?? "").toUpperCase();
  const fp = footprint.toUpperCase();
  const color = prefix.startsWith("R")
    ? 0x1f2937
    : prefix.startsWith("C")
      ? 0xc7a36b
      : prefix.startsWith("L")
        ? 0x4b5563
        : prefix.startsWith("D") || prefix.startsWith("LED")
          ? 0x111827
          : prefix.startsWith("J") || prefix.startsWith("P") || /SIL|HDR|CONN|PIN/.test(fp)
            ? 0x262626
            : 0x111827;

  // IPC-7351 names: <family><LL><WW>X<HH...> in tenths / hundredths of a millimetre.
  const ipc = fp.match(/^[A-Z]+?(\d{2})(\d{2})X(\d{2,3})/);
  if (ipc) {
    const l = Number(ipc[1]) / 10;
    const w = Number(ipc[2]) / 10;
    const h = Number(ipc[3]) / 100;
    if (l > 0 && w > 0) return { l, w, h: Math.max(0.3, h), color };
  }
  const chip = fp.match(/(?:^|[^0-9])(0201|0402|0603|0805|1206|1210|2010|2512)(?![0-9])/);
  if (chip) {
    const [l, w] = IMPERIAL_CHIP[chip[1]];
    return { l, w, h: prefix.startsWith("C") ? w * 0.8 : 0.45, color };
  }
  const pins = fp.match(/(?:SIL|HDR|PIN|CONN|HEADER)[^0-9]*(?:\d+[^0-9]+)?(\d{1,2})(?![0-9])/);
  if (pins || prefix.startsWith("J") || prefix.startsWith("P")) {
    const n = pins ? Math.max(1, Number(pins[1])) : 2;
    return { l: n * 2.54, w: 2.5, h: 8.5, color };
  }
  if (/SOT-?23|SOT23/.test(fp)) return { l: 2.9, w: 1.3, h: 1.0, color };
  if (/SOT-?223/.test(fp)) return { l: 6.5, w: 3.5, h: 1.6, color };
  if (/SOD/.test(fp)) return { l: 2.7, w: 1.6, h: 1.0, color };
  if (/SOIC|SO-?8/.test(fp)) return { l: 4.9, w: 3.9, h: 1.5, color };
  if (prefix.startsWith("R")) return { l: 1.6, w: 0.8, h: 0.45, color };
  if (prefix.startsWith("C")) return { l: 1.6, w: 0.8, h: 0.8, color };
  if (prefix.startsWith("D") || prefix.startsWith("LED")) return { l: 2.0, w: 1.2, h: 0.9, color };
  if (prefix.startsWith("Q")) return { l: 2.9, w: 1.3, h: 1.0, color };
  if (prefix.startsWith("U") || prefix.startsWith("IC")) return { l: 5.0, w: 4.0, h: 1.5, color };
  return { l: 2.0, w: 1.2, h: 1.0, color };
}

/** Footprint for a CPL row: BOM footprint first, else a Footprint/Package column in the CPL. */
export function cplFootprint(row: CplRow, bomFootprint?: string): string {
  if (bomFootprint) return bomFootprint;
  const key = Object.keys(row.raw).find((k) => /footprint|package|pattern/i.test(k));
  return key ? row.raw[key] : "";
}
