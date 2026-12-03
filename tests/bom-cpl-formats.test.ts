import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBomBytes } from "../src/lib/bom-parse";
import { parseCplBytes } from "../src/lib/cpl-parse";
import { validateBomAgainstCpl } from "../src/lib/bom-cpl-validate";
import { sniffMatchesExtension } from "../src/lib/pcb-file-ref";
import { decodeTextFile, detectDelimiter } from "../src/lib/text-table";

const BOARD = { lengthMm: 80, widthMm: 50 };

function utf16le(text: string, withBom = true): ArrayBuffer {
  const bytes = new Uint8Array((withBom ? 2 : 0) + text.length * 2);
  let o = 0;
  if (withBom) {
    bytes[o++] = 0xff;
    bytes[o++] = 0xfe;
  }
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    bytes[o++] = c & 0xff;
    bytes[o++] = c >> 8;
  }
  return bytes.buffer;
}

const utf8 = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;

// EasyEDA / JLCPCB style: UTF-16 LE, tab separated, designators with commas inside one cell.
const EASYEDA_BOM =
  "ID\tName\tDesignator\tFootprint\tQuantity\tManufacturer Part\n" +
  "1\t100nF\tC1,C2,C3\tC0402\t3\tCL05B104KO5NNNC\n" +
  "2\t10k\tR1,R2\tR0402\t2\t0402WGF1002TCE\n";
const EASYEDA_CPL =
  "Designator\tFootprint\tMid X\tMid Y\tRef X\tRef Y\tPad X\tPad Y\tLayer\tRotation\tComment\n" +
  "C1\tC0402\t10.1mm\t5.2mm\t10.1mm\t5.2mm\t9.6mm\t5.2mm\tT\t0\t100nF\n" +
  "C2\tC0402\t12.1mm\t5.2mm\t12.1mm\t5.2mm\t11.6mm\t5.2mm\tT\t90\t100nF\n" +
  "C3\tC0402\t14.1mm\t5.2mm\t14.1mm\t5.2mm\t13.6mm\t5.2mm\tB\t180\t100nF\n" +
  "R1\tR0402\t20mm\t8mm\t20mm\t8mm\t19.5mm\t8mm\tT\t0\t10k\n" +
  "R2\tR0402\t22mm\t8mm\t22mm\t8mm\t21.5mm\t8mm\tT\t270\t10k\n";

test("EasyEDA UTF-16 tab-separated BOM + CPL are read and cross-check cleanly", async () => {
  const bom = await parseBomBytes(utf16le(EASYEDA_BOM), "BOM_Board.csv");
  const cpl = await parseCplBytes(utf16le(EASYEDA_CPL), "PickAndPlace_Board.csv");
  assert.equal(bom.rows.length, 2);
  assert.deepEqual(bom.rows[0].refs, ["C1", "C2", "C3"]);
  assert.equal(bom.rows[0].mpn, "CL05B104KO5NNNC");
  assert.equal(cpl.rows.length, 5);
  assert.equal(cpl.rows[2].side, "bottom");
  const v = validateBomAgainstCpl(bom.rows, cpl.rows, BOARD);
  assert.equal(v.ok, true, v.issues.join(" | "));
});

test("UTF-16 without byte-order mark is still detected", async () => {
  const bom = await parseBomBytes(utf16le(EASYEDA_BOM, false), "bom.csv");
  assert.equal(bom.rows.length, 2);
});

test("Excel 'CSV UTF-8' byte-order mark does not hide the first column", async () => {
  const text = "﻿Designator,Qty,MPN\nR1,1,RC0805\n";
  const bom = await parseBomBytes(utf8(text), "bom.csv");
  assert.equal(bom.mapping.designator, "Designator");
  assert.deepEqual(bom.rows[0].refs, ["R1"]);
});

test("semicolon-separated CPL (European Excel) is read", async () => {
  const cpl = await parseCplBytes(
    utf8("Designator;Mid X;Mid Y;Rotation;Layer\nR1;12,5;25;0;Top\n"),
    "cpl.csv",
  );
  assert.equal(cpl.rows.length, 1);
  assert.equal(cpl.rows[0].designator, "R1");
});

test("KiCad .pos placement file is read with units", async () => {
  const pos =
    "### Footprint positions - created on 2026-12-03 ###\n" +
    "## Unit = mm, Angle = deg.\n" +
    "## Side : All\n" +
    "# Ref     Val       Package                PosX       PosY       Rot  Side\n" +
    "C1        100n      C_0402_1005Metric     10.0000    -5.0000    90.0000  top\n" +
    "R1        10k       R_0402_1005Metric     20.0000    -8.0000   180.0000  bottom\n" +
    "## End\n";
  const cpl = await parseCplBytes(utf8(pos), "board-all.pos");
  assert.equal(cpl.rows.length, 2);
  assert.equal(cpl.rows[0].designator, "C1");
  assert.equal(cpl.rows[0].xMm, 10);
  assert.equal(cpl.rows[0].rotation, 90);
  assert.equal(cpl.rows[1].side, "bottom");
  assert.equal(
    cpl.rows.every((r) => r.coordValid),
    true,
  );
});

test("delimiter detection prefers tab, then the more frequent of , and ;", () => {
  assert.equal(detectDelimiter("a\tb,c"), "\t");
  assert.equal(detectDelimiter("a;b;c"), ";");
  assert.equal(detectDelimiter('a,"x;y",c'), ",");
  assert.equal(decodeTextFile(utf16le("Hi")), "Hi");
});

test("upload check accepts UTF-16 text and .pos, still rejects HTML", () => {
  const head16 = new Uint8Array(utf16le(EASYEDA_BOM)).subarray(0, 64);
  assert.equal(sniffMatchesExtension("bom.csv", head16), true);
  const pos = new TextEncoder().encode("### Footprint positions");
  assert.equal(sniffMatchesExtension("board.pos", pos), true);
  const html16 = new Uint8Array(utf16le("<!DOCTYPE html><html>")).subarray(0, 64);
  assert.equal(sniffMatchesExtension("bom.csv", html16), false);
  const binary = new Uint8Array([0x4d, 0x5a, 0x00, 0x90, 0x00, 0x03, 0x00, 0x00]);
  assert.equal(sniffMatchesExtension("bom.csv", binary), false);
});

// Real customer export (Part ID header, "IR SEN" designator with a space, unnamed notes column).
const PARTID_BOM =
  "Part ID,Value,Package,\n" +
  "U1,UG2864HSWEG01,1X3007MM,\n" +
  "IR SEN,TSOP1738,TSOP1738,Leave\n" +
  "C1,1.0u,CAPC1608X87,\n" +
  'SCLSDA,,SIL-100-02,"2 pin angle 90, L shape "\n';
const PARTID_CPL =
  "Part ID,X,Y,Rotation,Layer\n" +
  "U1,34.45,13.2,0,TOP\n" +
  "IR SEN,55.5899,16.1,180,BOT\n" +
  "C1,15.6,11.5,90,TOP\n" +
  "SCLSDA,15.27,4.49999,0,TOP\n";

test("'Part ID' header and 'IR SEN' designator: BOM and CPL match", async () => {
  const bom = await parseBomBytes(utf8(PARTID_BOM), "boardBOM.csv");
  const cpl = await parseCplBytes(utf8(PARTID_CPL), "boardCPL.csv");
  assert.equal(bom.mapping.designator, "Part ID");
  assert.equal(cpl.mapping.designator, "Part ID");
  assert.deepEqual(bom.rows[1].refs, ["IR SEN"]);
  assert.equal(bom.rows[1].qty, 1);
  assert.equal(cpl.rows[1].side, "bottom");
  const v = validateBomAgainstCpl(bom.rows, cpl.rows, BOARD);
  assert.equal(v.ok, true, v.issues.join(" | "));
});

test("designator column is found by its contents when the header is unknown", async () => {
  const bom = await parseBomBytes(utf8("Item,Val\nR1,10k\nC1 C2,100n\n"), "b.csv");
  assert.equal(bom.mapping.designator, "Item");
  assert.deepEqual(bom.rows[1].refs, ["C1", "C2"]);
});

test("a CPL in the BOM box (and a BOM in the CPL box) is flagged as the wrong file", async () => {
  const wrongBom = await parseBomBytes(utf8(PARTID_CPL), "cpl.csv");
  assert.equal(wrongBom.wrongFile, true);
  const wrongCpl = await parseCplBytes(utf8(PARTID_BOM), "bom.csv");
  assert.equal(wrongCpl.wrongFile, true);
  const ok = await parseBomBytes(utf8(PARTID_BOM), "bom.csv");
  assert.equal(Boolean(ok.wrongFile), false);
});
