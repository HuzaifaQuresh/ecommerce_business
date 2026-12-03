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
