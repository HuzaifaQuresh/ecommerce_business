import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyzeProductSeo,
  normalizeProductEditorial,
  resolveProductSeo,
  suggestSeoTitle,
} from "../src/lib/product-editorial";

function score(title: string, opts: { seoTitle?: string; lead?: string; price?: number } = {}) {
  const ed = normalizeProductEditorial({});
  ed.seo.title = opts.seoTitle ?? "";
  ed.card.summary = opts.lead ?? "";
  const r = resolveProductSeo(
    { title, description: "", price_pkr: opts.price ?? null, image_url: "" },
    ed,
  );
  const a = analyzeProductSeo({
    title: r.title,
    description: r.description,
    keyword: "",
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    content: "",
    lead: ed.card.summary,
    featuredImage: "",
    titleIsAuto: r.titleIsAuto,
    descriptionIsAuto: r.descriptionIsAuto,
    productTitle: title,
  });
  const check = (id: string) => a.checks.find((c) => c.id === id)!;
  return { a, r, check };
}

test("a one-letter product title no longer earns full title points", () => {
  const { check } = score("T");
  assert.equal(check("title").status, "warn");
  assert.equal(check("title").label, "Product title is too short");
});

test("a full product name earns the title points", () => {
  const { check } = score("Tuya Zigbee PIR Motion Sensor", { price: 2500 });
  assert.equal(check("title").status, "good");
  assert.equal(check("title").earned, 10);
});

test("score rises as a better title and lead are added", () => {
  const empty = score("").a.score;
  const short = score("Plug").a.score;
  const full = score("Tuya WiFi Smart Plug 16A with Energy Monitor", { price: 2500 }).a.score;
  const withLead = score("Tuya WiFi Smart Plug 16A with Energy Monitor", {
    price: 2500,
    lead: "Control any appliance from your phone and see how much power it uses, with schedules and timers.",
  }).a.score;
  assert.ok(
    empty < short && short < full && full < withLead,
    `${empty} ${short} ${full} ${withLead}`,
  );
});

test("meta made from the title only is marked generic", () => {
  const { check } = score("Tuya Zigbee PIR Motion Sensor", { price: 2500 });
  assert.equal(check("meta").label, "Meta description is generic");
});

test("long product names are shortened at a word, without an ellipsis", () => {
  const t = suggestSeoTitle({
    title: "Tuya WiFi Smart Curtain Motor with Remote Control and Alexa Google Support",
  });
  assert.ok(t.length <= 60 && t.length >= 30, t);
  assert.ok(!t.includes("…"), t);
  assert.ok(t.endsWith("| SmartZone"), t);
  assert.ok(!/\b(with|and)\s*\|/.test(t), t);
});
