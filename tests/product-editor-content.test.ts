import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeProductEditorial,
  parseProductContent,
  contentToPlainText,
} from "../src/lib/product-editorial";
import { advancePaymentMessage } from "../src/lib/checkout-pricing";
import { productPageStructuredData } from "../src/lib/seo";

test("toolbar formats parse into safe blocks", () => {
  const blocks = parseProductContent(
    [
      "## Features",
      "> Works with Alexa",
      "> and Google Home",
      "",
      "---",
      "| Feature | Detail |",
      "| --- | --- |",
      "| Power | 12 V |",
      "| Range |",
      "",
      "```",
      "  AT+RST",
      "```",
      "1. one",
      "2. two",
    ].join("\n"),
  );
  assert.deepEqual(
    blocks.map((b) => b.type),
    ["h2", "quote", "hr", "table", "code", "ol"],
  );
  assert.deepEqual(blocks[1], { type: "quote", text: "Works with Alexa and Google Home" });
  assert.deepEqual(blocks[3], {
    type: "table",
    head: ["Feature", "Detail"],
    rows: [
      ["Power", "12 V"],
      ["Range", ""],
    ],
  });
  assert.deepEqual(blocks[4], { type: "code", text: "  AT+RST" });
});

test("old content still parses the same way", () => {
  const blocks = parseProductContent("Intro text\n\n- a\n- b\n\n![Alt](https://x.test/a.webp)");
  assert.deepEqual(
    blocks.map((b) => b.type),
    ["p", "ul", "img"],
  );
  assert.equal(contentToPlainText("~~old~~ | **new**"), "old new");
});

test("editorial keeps hero image, order, categories and advance-payment flag", () => {
  const e = normalizeProductEditorial({
    media: { heroImageUrl: "https://x.test/hero.webp" },
    commerce: {
      advancePaymentOnly: true,
      sortOrder: "3.6",
      extraCategories: ["Smart Plugs", "Smart Plugs", " ", 5, "Sensors"],
    },
  });
  assert.equal(e.media.heroImageUrl, "https://x.test/hero.webp");
  assert.equal(e.commerce.advancePaymentOnly, true);
  assert.equal(e.commerce.sortOrder, 4);
  assert.deepEqual(e.commerce.extraCategories, ["Smart Plugs", "Sensors"]);

  const empty = normalizeProductEditorial({
    commerce: { advancePaymentOnly: "yes", sortOrder: "x" },
  });
  assert.equal(empty.commerce.advancePaymentOnly, false);
  assert.equal(empty.commerce.sortOrder, 0);
  assert.deepEqual(empty.commerce.extraCategories, []);
});

test("advance payment message names the products", () => {
  assert.match(advancePaymentMessage(["Robot arm"]), /^Robot arm must be paid in advance/);
  assert.match(advancePaymentMessage(["A", "B", "C"]), /^A, B and others/);
});

test("structured data uses the SKU and adds FAQ only when filled", () => {
  const data = productPageStructuredData({
    title: "Zigbee Sensor",
    slug: "zigbee-sensor",
    price_pkr: 2500,
    availability: "in_stock",
    category: "Sensors",
    sku: "TS0202",
    faqs: [
      { question: "Alexa?", answer: "Yes" },
      { question: " ", answer: "" },
    ],
  });
  assert.equal(data.length, 3);
  assert.equal(data[0].sku, "TS0202");
  assert.equal(data[1]["@type"], "BreadcrumbList");
  assert.equal((data[2].mainEntity as unknown[]).length, 1);
  assert.equal(productPageStructuredData({ title: "X", slug: "x" }).length, 2);
});
