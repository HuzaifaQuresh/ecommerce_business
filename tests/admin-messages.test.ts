import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePcbQuoteBody, pcbQuoteWhatsAppText } from "../src/lib/pcb-quote-view";
import { readableHeader, repairMojibake } from "../src/lib/email-text";

const REF_A =
  "pcb-file://pcb-files/pcb-quotes/2026-12/aca88b83-8d80-4c00-828a-fa5c19445e44-board.zip";
const REF_B =
  "pcb-file://pcb-files/pcb-quotes/2026-12/bca88b83-8d80-4c00-828a-fa5c19445e44-bom.csv";

test("PCB quote: contact, specs, notes and every file are separated", () => {
  const body = [
    "Phone: 03001234567",
    "Solution: PCB Fabrication & Assembly",
    "Quantity: 5 pcs (80x50mm)",
    "Budget: Rs. 12,500",
    "City: Lahore",
    "",
    "PCB Fabrication & Assembly Order Specs:",
    "- Size: 80x50mm, 2 Layers, 5 pcs",
    "- Stencil: No",
    `- Gerber File: board.zip (${REF_A})`,
    `- BOM File: bom.csv (${REF_B})`,
    "- CPL File: None",
    "",
    "Customer Notes: Need fast.",
    "",
    "Attachment: board.zip (12.0 KB)",
    `File: ${REF_A}`,
  ].join("\n");
  const v = parsePcbQuoteBody(body);
  assert.equal(v.phone, "03001234567");
  assert.equal(v.service, "PCB Fabrication & Assembly");
  assert.equal(v.city, "Lahore");
  assert.deepEqual(
    v.files.map((f) => [f.label, f.name, f.size]),
    [
      ["Gerber", "board.zip", "12.0 KB"],
      ["BOM", "bom.csv", undefined],
    ],
  );
  assert.deepEqual(
    v.specs.map((s) => s.label),
    ["Size", "Stencil"],
  );
  assert.equal(v.notes, "Need fast.");
  assert.ok(!JSON.stringify(v.specs).includes("pcb-file://"));
});

test("PCB quote: customer-typed links never become files", () => {
  const v = parsePcbQuoteBody(
    "- Attachment: https://evil.example/x.zip\nFile: https://evil.example/y.zip",
  );
  assert.equal(v.files.length, 0);
});

test("WhatsApp reply text greets the customer by first name", () => {
  assert.match(pcbQuoteWhatsAppText("Ali Khan", "PCB Fabrication"), /^Assalam o Alaikum Ali,/);
});

test("broken email subjects are repaired, normal text untouched", () => {
  assert.equal(repairMojibake("Weâ\u0080\u0099re here"), "We’re here");
  assert.equal(repairMojibake("#7 â\u0080 \u0093 Awaiting"), "#7 – Awaiting");
  assert.equal(repairMojibake("Café normal"), "Café normal");
  assert.equal(readableHeader("=?UTF-8?B?V2XigJlyZSBoZXJl?="), "We’re here");
});
