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
  { category: "Electrical Parts", image_url: "/c.webp" },
  { category: "CCTV Cameras", image_url: "/d.webp" },
  { category: "Arduino", image_url: "/e.webp" },
  { category: "Multimeters", image_url: "/f.webp" },
];

const saved = [
  { label: "Timer Switches", category: "Smart Switches", image_url: "/timer-photo.webp" },
  { label: "Smart Wall Switches", category: "Smart Switches", image_url: "" },
  { label: "Smart Door Locks", category: "Smart Door Locks", image_url: "/admin-lock.webp" },
  { label: "Wireless CCTV", category: "Smart Security Cameras", image_url: "/cam.webp" },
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
  assert.equal(switches.label, "Wall Switches");
  assert.notEqual(switches.image_url, "/timer-photo.webp");
  assert.equal(t.find((x) => x.category === "Electrical Parts")!.label, "Timers & Electrical");
});

test("only categories with products get a tile, and all groups are mixed in", () => {
  const cats = tiles().map((x) => x.category);
  assert.ok(!cats.includes("Smart Security Cameras")); // no products in this test catalogue
  for (const c of ["CCTV Cameras", "Arduino", "Multimeters", "Smart Door Locks"]) {
    assert.ok(cats.includes(c), c);
  }
  // Groups are interleaved: the first four tiles come from four different menu groups.
  assert.deepEqual(cats.slice(0, 4), [
    "Smart Door Locks",
    "CCTV Cameras",
    "Arduino",
    "Electrical Parts",
  ]);
});
