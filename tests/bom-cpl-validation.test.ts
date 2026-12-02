import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseBomCsv } from "../src/lib/bom-parse";
import { parseCplCsv } from "../src/lib/cpl-parse";
import { validateBomAgainstCpl } from "../src/lib/bom-cpl-validate";
import { SAMPLE_BOM_CSV, SAMPLE_CPL_CSV } from "../src/lib/pcb-sample-files";

const BOARD = { lengthMm: 80, widthMm: 50 };
const SAMPLE_BOM_FILE = readFileSync("public/pcb-samples/SmartZone_Sample_BOM.csv", "utf8");
const SAMPLE_CPL_FILE = readFileSync("public/pcb-samples/SmartZone_Sample_CPL.csv", "utf8");

const validate = (bom: string, cpl: string, board = BOARD) =>
  validateBomAgainstCpl(parseBomCsv(bom).rows, parseCplCsv(cpl).rows, board);

test("shipped sample files (public/pcb-samples) pass", () => {
  const v = validate(SAMPLE_BOM_FILE, SAMPLE_CPL_FILE);
  assert.equal(v.ok, true, v.issues.join(" | "));
  assert.deepEqual(v.issues, []);
});

test("built-in sample strings pass", () => {
  const v = validate(SAMPLE_BOM_CSV, SAMPLE_CPL_CSV);
  assert.equal(v.ok, true, v.issues.join(" | "));
});

test("duplicate BOM designators fail validation", () => {
  const bom = `${SAMPLE_BOM_FILE.trim()}\nR1,1,RC0805JR-0747KL,0805,47k Resistor\n`;
  const v = validate(bom, SAMPLE_CPL_FILE);
  assert.equal(v.ok, false);
  assert.deepEqual(v.duplicatesInBom, ["R1"]);
  assert.ok(v.issues.some((i) => /Duplicate BOM designators: R1/.test(i)));
});

test("same designator twice in one BOM line is a duplicate", () => {
  const bom = "Designator,Qty,MPN\nR1 R1,2,X\n";
  const cpl = "Designator,Mid X,Mid Y,Rotation,Layer\nR1,1,1,0,Top\n";
  assert.deepEqual(validate(bom, cpl).duplicatesInBom, ["R1"]);
});

test("DNP parts (flag column, DNP value, qty 0) are skipped, not errors", () => {
  const bom = [
    "Designator,Qty,MPN,Value,Populate",
    "R1,1,RC0805,10k,yes",
    "R2,1,RC0805,10k,no",
    "R3,1,,DNP,",
    "C9,0,CL21,100n,",
  ].join("\n");
  // R2/R3/C9 have no CPL rows, R3 also appears in the CPL — none of that is an error.
  const cpl = "Designator,Mid X,Mid Y,Rotation,Layer\nR1,5,5,0,Top\nR3,6,6,0,Top\n";
  const v = validate(bom, cpl);
  assert.equal(v.ok, true, v.issues.join(" | "));
  assert.deepEqual(v.dnp, ["C9", "R2", "R3"]);
  assert.ok(v.warnings.some((w) => /do-not-place/.test(w)));
});

test("fiducials, test points and mounting holes in the CPL are ignored", () => {
  const cpl = `${SAMPLE_CPL_FILE.trim()}\nFID1,2,2,0,Top\nTP3,4,4,0,Top\nMH1,1,49,0,Top\n`;
  const v = validate(SAMPLE_BOM_FILE, cpl);
  assert.equal(v.ok, true, v.issues.join(" | "));
  assert.deepEqual(v.nonPlacement.sort(), ["FID1", "MH1", "TP3"]);
});

test("missing components and extra CPL parts fail", () => {
  const cplMissingU1 = SAMPLE_CPL_FILE.split("\n")
    .filter((l) => !l.startsWith("U1,"))
    .join("\n");
  const v = validate(SAMPLE_BOM_FILE, `${cplMissingU1}\nQ7,10,10,0,Top\n`);
  assert.equal(v.ok, false);
  assert.deepEqual(v.bomOnly, ["U1"]);
  assert.deepEqual(v.cplOnly, ["Q7"]);
});

test("invalid coordinates are reported, never treated as 0,0", () => {
  const cpl = SAMPLE_CPL_FILE.replace("U1,30.00,45.00", "U1,,45.00").replace("D1,18.00", "D1,abc");
  const v = validate(SAMPLE_BOM_FILE, cpl);
  assert.equal(v.ok, false);
  assert.deepEqual(v.invalidCoordinates.sort(), ["D1", "U1"]);
});

test("rotation must be numeric; values are normalised to 0–360", () => {
  const cpl = SAMPLE_CPL_FILE.replace("C1,15.20,25.40,90", "C1,15.20,25.40,abc");
  const v = validate(SAMPLE_BOM_FILE, cpl);
  assert.deepEqual(v.invalidRotation, ["C1"]);
  const rows = parseCplCsv(
    "Designator,Mid X,Mid Y,Rotation,Layer\nR1,1,1,-90,Top\nR2,1,1,450,Top\n",
  ).rows;
  assert.deepEqual(
    rows.map((r) => r.rotation),
    [270, 90],
  );
});

test("board side must be top or bottom", () => {
  const cpl = SAMPLE_CPL_FILE.replace("D1,18.00,12.50,180,Top", "D1,18.00,12.50,180,Middle");
  const v = validate(SAMPLE_BOM_FILE, cpl);
  assert.deepEqual(v.invalidSide, ["D1"]);
  const sides = parseCplCsv(
    "Designator,Mid X,Mid Y,Rotation,Layer\nA1,1,1,0,B\nA2,1,1,0,TopLayer\nA3,1,1,0,Bottom\n",
  ).rows;
  assert.deepEqual(
    sides.map((r) => r.side),
    ["bottom", "top", "bottom"],
  );
});

test("measurement units: mil / inch converted to mm (header or value suffix)", () => {
  const milHeader = parseCplCsv(
    "Designator,Mid X (mil),Mid Y (mil),Rotation,Layer\nR1,1000,500,0,Top\n",
  );
  assert.equal(milHeader.unit, "mil");
  assert.equal(milHeader.rows[0].xMm, 25.4);
  assert.equal(milHeader.rows[0].yMm, 12.7);
  const suffix = parseCplCsv(
    "Designator,Mid X,Mid Y,Rotation,Layer\nR1,1in,250mil,0,Top\nR2,12.5mm,3,0,Top\n",
  );
  assert.deepEqual(
    suffix.rows.map((r) => [r.xMm, r.yMm]),
    [
      [25.4, 6.35],
      [12.5, 3],
    ],
  );
});

test("mils read as mm are flagged as a unit problem", () => {
  // 1000 mil = 25.4 mm, but without a unit it would be read as 1000 mm — far outside 80x50.
  const cpl =
    "Designator,Mid X,Mid Y,Rotation,Layer\nR1,1000,500,0,Top\nC1,1200,600,0,Top\nU1,2000,1500,0,Top\nD1,900,400,0,Top\n";
  const v = validate(SAMPLE_BOM_FILE, cpl);
  assert.equal(v.ok, false);
  assert.ok(v.warnings.some((w) => /mils or inches/.test(w)));
});

test("BOM quantity must match the number of designators", () => {
  const bom = 'Designator,Qty,MPN\n"R1,R2",3,X\n';
  const cpl = "Designator,Mid X,Mid Y,Rotation,Layer\nR1,1,1,0,Top\nR2,2,2,0,Top\n";
  const v = validate(bom, cpl);
  assert.equal(v.ok, false);
  assert.deepEqual(v.qtyMismatches, [{ designator: "R1,R2", qty: 3, refs: 2 }]);
});
