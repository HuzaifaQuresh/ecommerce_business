import { test } from "node:test";
import assert from "node:assert/strict";
import { PCB_DOC_EXT, PCB_UPLOAD_EXT, sniffMatchesExtension } from "../src/lib/pcb-file-ref";

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(60).fill(0x20)]);

test("upload list accepts KiCad .pos and design documents", () => {
  for (const name of [
    "board.zip",
    "bom.xlsx",
    "cpl.csv",
    "board-top.pos",
    "sketch.pdf",
    "a.png",
    "b.JPG",
    "c.jpeg",
  ]) {
    assert.ok(PCB_UPLOAD_EXT.test(name), name);
  }
  for (const name of ["run.exe", "page.html", "x.svg", "y.js"]) {
    assert.equal(PCB_UPLOAD_EXT.test(name), false, name);
  }
  assert.ok(PCB_DOC_EXT.test("sketch.pdf"));
  assert.equal(PCB_DOC_EXT.test("bom.csv"), false);
});

test("PDF / PNG / JPG must really be that file type", () => {
  assert.equal(sniffMatchesExtension("s.pdf", bytes(0x25, 0x50, 0x44, 0x46, 0x2d)), true);
  assert.equal(sniffMatchesExtension("s.png", bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a)), true);
  assert.equal(sniffMatchesExtension("s.jpg", bytes(0xff, 0xd8, 0xff, 0xe0)), true);
  assert.equal(sniffMatchesExtension("s.jpeg", bytes(0xff, 0xd8, 0xff, 0xdb)), true);
  // Renamed HTML / executables are rejected.
  const html = new TextEncoder().encode("<!doctype html><script>alert(1)</script>");
  assert.equal(sniffMatchesExtension("s.pdf", html), false);
  assert.equal(sniffMatchesExtension("s.png", bytes(0x4d, 0x5a, 0x90)), false);
  assert.equal(sniffMatchesExtension("s.jpg", bytes(0x25, 0x50, 0x44, 0x46)), false);
});
