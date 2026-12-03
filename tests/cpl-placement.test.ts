import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCplCsv } from "../src/lib/cpl-parse";
import { chooseCplOffset, placeParts, svgFrame } from "../src/lib/cpl-placement";

// Same header shape pcb-stackup produces (61 × 21 mm board, origin 0.1 mm).
const TOP =
  '<svg viewBox="100 100 61000 21000" width="61mm" height="21mm"><g transform="translate(0,21200) scale(1,-1)"></g></svg>';
const BOTTOM =
  '<svg viewBox="100 100 61000 21000" width="61mm" height="21mm"><g transform="translate(0,21200) scale(1,-1)"><g transform="translate(61200,0) scale(-1,1)"></g></g></svg>';
const CPL = parseCplCsv(
  "Part ID,X,Y,Rotation,Layer\nU1,34.45,13.2,0,TOP\nIR SEN,55.5899,16.1,180,BOT\nC6,29.2999,7.30001,-90,TOP\n",
).rows;

test("svgFrame reads viewBox, units and mirroring", () => {
  const t = svgFrame(TOP)!;
  assert.deepEqual(
    [t.vx, t.vy, t.vw, t.vh, t.unitsPerMm, t.mirrored],
    [100, 100, 61000, 21000, 1000, false],
  );
  assert.equal(svgFrame(BOTTOM)!.mirrored, true);
  assert.equal(
    svgFrame('<svg viewBox="0 0 2400 800" width="2.4in" height="0.8in"></svg>')!.unitsPerMm,
    1000 / 25.4,
  );
  assert.equal(svgFrame("<svg></svg>"), null);
});

test("top parts land at Gerber X/Y with Y flipped", () => {
  const frame = svgFrame(TOP)!;
  const r = placeParts(CPL, frame, "top", chooseCplOffset(CPL, frame));
  assert.equal(r.parts.length, 2);
  const u1 = r.parts.find((p) => p.row.designator === "U1")!;
  assert.equal(u1.sx, 34450);
  assert.equal(Math.round(u1.sy), 21200 - 13200);
  assert.equal(u1.inside, true);
  assert.equal(r.shifted, false);
  const c6 = r.parts.find((p) => p.row.designator === "C6")!;
  assert.equal(c6.screenRotation, -270); // -90° normalised to 270 in the CPL, drawn clockwise
});

test("bottom parts are mirrored like the bottom preview", () => {
  const frame = svgFrame(BOTTOM)!;
  const r = placeParts(CPL, frame, "bottom");
  assert.equal(r.parts.length, 1);
  assert.equal(Math.round(r.parts[0].sx), 61200 - 55590);
  assert.equal(r.parts[0].inside, true);
});

test("CPL measured from the board corner is shifted onto the board", () => {
  const frame = svgFrame(
    '<svg viewBox="50000 20000 30000 20000" width="30mm" height="20mm"></svg>',
  )!;
  const rows = parseCplCsv("Ref,X,Y,Rot,Side\nR1,5,5,0,top\nR2,25,15,0,top\n").rows;
  const off = chooseCplOffset(rows, frame);
  assert.deepEqual(off, { x: 50, y: 20 });
  const r = placeParts(rows, frame, "top", off);
  assert.equal(r.outside.length, 0);
  assert.equal(r.shifted, true);
});

test("part sizes come from IPC / chip footprint names", async () => {
  const { partBoxMm } = await import("../src/lib/cpl-placement");
  assert.deepEqual((({ l, w, h }) => ({ l, w, h }))(partBoxMm("C1", "CAPC1608X87")), {
    l: 1.6,
    w: 0.8,
    h: 0.87,
  });
  assert.equal(partBoxMm("R2", "RESC1608X50A").l, 1.6);
  assert.equal(partBoxMm("D1", "SOD3715X135N").l, 3.7);
  assert.equal(partBoxMm("R9", "R0805").l, 2.0);
  assert.equal(partBoxMm("IRGV5", "SIL-100-03").l, 3 * 2.54);
  assert.equal(partBoxMm("U7", "").l, 5);
});

test("board fraction maps the top view to 0..1", async () => {
  const { boardFraction } = await import("../src/lib/cpl-placement");
  const frame = svgFrame(TOP)!;
  const f = boardFraction(CPL[0], frame);
  assert.ok(Math.abs(f.fx - (34450 - 100) / 61000) < 1e-9);
  assert.ok(Math.abs(f.fy - (21200 - 13200 - 100) / 21000) < 1e-9);
});
