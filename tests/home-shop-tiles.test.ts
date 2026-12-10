import { test } from "node:test";
import assert from "node:assert/strict";
import { buildShopCategoryTiles } from "../src/lib/home-showcase";
import {
  STORE_NAV,
  STORE_NAV_IMAGES,
  productMatchesCategory,
  storeNavLabel,
} from "../src/lib/categories";

const products = [
  { category: "Smart Door Locks", image_url: "/a.webp" },
  { category: "Smart Switches", image_url: "/b.webp" },
  { category: "Gas Detectors", image_url: "/c.webp" },
  { category: "Door Sensors", image_url: "/d.webp" },
  { category: "Smart Security Cameras", image_url: "/e.webp" },
  { category: "Smart Plugs", image_url: "/f.webp" },
];

const saved = [
  { label: "Timer Switches", category: "Smart Switches", image_url: "/timer-photo.webp" },
  { label: "Smart Wall Switches", category: "Smart Switches", image_url: "" },
  { label: "Smart Door Locks", category: "Smart Door Locks", image_url: "/admin-lock.webp" },
  // Old tiles saved before the menu change: not shop categories any more.
  { label: "Arduino", category: "Arduino", image_url: "/arduino.webp" },
  { label: "Tuya Sensors", category: "Tuya Sensors", image_url: "" },
];

const tiles = () =>
  buildShopCategoryTiles(
    saved,
    products,
    STORE_NAV,
    STORE_NAV_IMAGES,
    storeNavLabel,
    productMatchesCategory,
  );

test("one tile per category, named like the shop menu", () => {
  const t = tiles();
  const cats = t.map((x) => x.category);
  assert.equal(new Set(cats).size, cats.length);
  const switches = t.find((x) => x.category === "Smart Switches")!;
  assert.equal(switches.label, "Smart Switches");
  assert.notEqual(switches.image_url, "/timer-photo.webp");
  assert.equal(t.find((x) => x.category === "Gas Detectors")!.label, "Gas Sensors");
});

test("only shop categories with products get a tile, and all groups are mixed in", () => {
  const cats = tiles().map((x) => x.category);
  assert.ok(!cats.includes("Gateways")); // no products in this test catalogue
  assert.ok(!cats.includes("Arduino")); // old saved tile with no shop products
  assert.ok(!cats.includes("Tuya Sensors")); // only repeats the sensor tiles
  // Groups are interleaved: the first three tiles come from the three menu groups.
  assert.deepEqual(cats.slice(0, 3), ["Smart Switches", "Door Sensors", "Smart Security Cameras"]);
});
