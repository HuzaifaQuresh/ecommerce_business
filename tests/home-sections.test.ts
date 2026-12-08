import { test } from "node:test";
import assert from "node:assert/strict";
import { buildHomeSections, homeRotationSeed } from "../src/lib/home-featured";
import { getStoreNavGroup } from "../src/lib/categories";

type P = {
  id: string;
  category: string;
  tags: string[];
  availability: string;
  price_pkr: number;
  image_url: string;
  created_at: string | null;
};

const CATS = [
  ...Array(60).fill("Smart Door Locks"),
  ...Array(40).fill("Smart Switches"),
  ...Array(10).fill("Smart Security Cameras"),
  ...Array(4).fill("NVR / DVR Recorders"),
  ...Array(6).fill("Arduino"),
  ...Array(5).fill("Sensor Modules"),
  ...Array(3).fill("Multimeters"),
  ...Array(2).fill("Electrical Parts"),
];
const products: P[] = CATS.map((category, i) => ({
  id: `p${i}`,
  category,
  tags: i === 70 ? ["featured"] : [],
  availability: "in_stock",
  price_pkr: 1000 + i,
  image_url: `/img/${i}.webp`,
  created_at: i >= 100 ? new Date(Date.UTC(2026, 11, 1 + (i - 100))).toISOString() : null,
}));

test("featured mixes all four menu groups, admin-featured first", () => {
  const { featured } = buildHomeSections(products, 12345);
  assert.equal(featured.length, 8);
  assert.equal(featured[0].id, "p70");
  const groups = new Set(featured.map((p) => getStoreNavGroup(p.category)));
  for (const g of ["Smart Home", "Cameras & Doorbells", "Electronics", "Industrial & Tools"]) {
    assert.ok(groups.has(g), `missing ${g}`);
  }
  const locks = featured.filter((p) => p.category === "Smart Door Locks").length;
  assert.ok(locks <= 2, `too many locks: ${locks}`);
});

test("sections never repeat a product", () => {
  const s = buildHomeSections(products, 777);
  const ids = [...s.featured, ...s.fresh, ...s.forYou].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(s.pool.length >= 24);
});

test("new arrivals are the newest added products", () => {
  const { fresh } = buildHomeSections(products, 1);
  assert.ok(fresh.length > 0 && fresh.length <= 8);
  const dates = fresh.map((p) => Date.parse(p.created_at!));
  assert.deepEqual(
    dates,
    [...dates].sort((a, b) => b - a),
  );
  assert.ok(fresh.every((p) => p.created_at));
});

test("the mix changes between rotation windows but is stable inside one", () => {
  const a = buildHomeSections(products, 100)
    .featured.map((p) => p.id)
    .join();
  const a2 = buildHomeSections(products, 100)
    .featured.map((p) => p.id)
    .join();
  const b = buildHomeSections(products, 101)
    .featured.map((p) => p.id)
    .join();
  assert.equal(a, a2);
  assert.notEqual(a, b);
  const t = Date.parse("2026-12-08T10:00:00Z");
  assert.equal(homeRotationSeed(t), homeRotationSeed(t + 60 * 1000));
  assert.notEqual(homeRotationSeed(t), homeRotationSeed(t + 3 * 60 * 60 * 1000));
});
