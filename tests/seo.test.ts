import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { absoluteUrl, buildPageHead, clipMeta, productJsonLd, websiteJsonLd } from "../src/lib/seo";

test("SEO canonical URLs stay on the production origin", () => {
  const head = buildPageHead({
    title: "Test page",
    description: "Test description",
    path: "/products",
    canonicalUrl: "/products?category=Gateways",
  });

  assert.equal(head.links[0].href, "https://smartzone.pk/products?category=Gateways");
  assert.equal(absoluteUrl("/pcb"), "https://smartzone.pk/pcb");
});

test("private route head output is noindex and nofollow", () => {
  const head = buildPageHead({
    title: "Admin",
    description: "Private dashboard",
    path: "/admin",
    noindex: true,
    nofollow: true,
  });

  assert.ok(
    head.meta.some((item) => item.name === "robots" && item.content === "noindex,nofollow"),
  );
});

test("metadata helpers use safe title and description lengths", () => {
  assert.ok(clipMeta("A".repeat(300), 155).length <= 155);
  const head = buildPageHead({
    title: "T".repeat(300),
    description: "D".repeat(300),
    path: "/",
  });
  assert.ok(String(head.meta.find((item) => item.title)?.title).length <= 65);
  assert.ok(String(head.meta.find((item) => item.name === "description")?.content).length <= 155);
});

test("product schema does not emit an offer for quote-only or obsolete products", () => {
  const quote = productJsonLd({
    title: "Custom PCB",
    slug: "custom-pcb",
    price_pkr: 0,
  });
  assert.equal("offers" in quote, false);

  const obsolete = productJsonLd({
    title: "Old device",
    slug: "old-device",
    price_pkr: 5000,
    availability: "obsolete",
  });
  assert.equal("offers" in obsolete, false);
});

test("site discovery files include production sitemap and AI context", () => {
  const robots = readFileSync("public/robots.txt", "utf8");
  const sitemap = readFileSync("public/sitemap.xml", "utf8");

  assert.match(robots, /Sitemap: https:\/\/smartzone\.pk\/sitemap\.xml/);
  assert.match(sitemap, /<loc>https:\/\/smartzone\.pk\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/smartzone\.pk\/smartzone<\/loc>/);
  assert.ok(existsSync("public/llms.txt"));
  assert.ok(existsSync("public/llms-full.txt"));
});

test("website schema identifies SmartZone as a Pakistan website", () => {
  const schema = websiteJsonLd();
  assert.equal(schema.url, "https://smartzone.pk");
  assert.equal(schema.name, "SmartZone");
});
