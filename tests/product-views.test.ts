import { test } from "node:test";
import assert from "node:assert/strict";
import {
  loadProductViewStats,
  productSlugFromPath,
  recordStorefrontVisit,
} from "../src/lib/traffic-store";
import { buildTopProducts } from "../src/lib/top-products";

function fakeKv() {
  const store = new Map<string, string>();
  return {
    store,
    kv: {
      get: async (k: string) => store.get(k) ?? null,
      put: async (k: string, v: string) => void store.set(k, v),
    } as unknown as KVNamespace,
  };
}

test("product slug is read only from product pages", () => {
  assert.equal(productSlugFromPath("/products/tysh-as81"), "tysh-as81");
  assert.equal(productSlugFromPath("/products/tysh-as81/"), "tysh-as81");
  assert.equal(productSlugFromPath("/products"), null);
  assert.equal(productSlugFromPath("/products/a/b"), null);
  assert.equal(productSlugFromPath("/pcb"), null);
});

test("views count every open, people count each browser once", async () => {
  const { kv } = fakeKv();
  const visit = (sessionId: string, visitorId: string, path = "/products/smart-plug") =>
    recordStorefrontVisit(kv, { sessionId, visitorId, path });
  await visit("session-aaaa", "visitor-1111");
  await visit("session-aaaa", "visitor-1111");
  await visit("session-bbbb", "visitor-1111"); // same person, new tab
  await visit("session-cccc", "visitor-2222");
  await visit("session-cccc", "visitor-2222", "/products/door-lock");
  await visit("session-cccc", "visitor-2222", "/pcb");

  const rows = await loadProductViewStats(kv);
  const plug = rows.find((r) => r.slug === "smart-plug")!;
  assert.equal(plug.viewsAll, 4);
  assert.equal(plug.views7, 4);
  assert.equal(plug.views30, 4);
  assert.equal(plug.people, 2);
  assert.equal(rows.find((r) => r.slug === "door-lock")!.people, 1);
  assert.equal(rows.length, 2);
});

test("visits from a Google search are counted per product", async () => {
  const { kv } = fakeKv();
  await recordStorefrontVisit(kv, {
    sessionId: "session-gggg",
    visitorId: "visitor-gggg",
    path: "/products/smart-plug",
    fromGoogle: true,
  });
  await recordStorefrontVisit(kv, {
    sessionId: "session-hhhh",
    visitorId: "visitor-hhhh",
    path: "/products/smart-plug",
  });
  const plug = (await loadProductViewStats(kv)).find((r) => r.slug === "smart-plug")!;
  assert.equal(plug.viewsAll, 2);
  assert.equal(plug.fromGoogle, 1);
});

test("top products rank by views, people or sold", () => {
  const catalog = [
    { id: "1", slug: "a", title: "Plug A" },
    { id: "2", slug: "b", title: "Lock B" },
    { id: "3", slug: "c", title: "Camera C" },
  ];
  const views = [
    { slug: "a", views7: 5, views30: 10, viewsAll: 50, people: 3 },
    { slug: "b", views7: 9, views30: 9, viewsAll: 9, people: 8 },
  ];
  const now = Date.parse("2026-12-08T00:00:00Z");
  const sales = [
    {
      product_id: "3",
      title: "Camera C",
      quantity: 4,
      price_pkr: 1000,
      created_at: "2026-12-07T00:00:00Z",
    },
    { title: "lock b", quantity: 1, price_pkr: 500, created_at: "2026-10-01T00:00:00Z" },
  ];
  const by = (sortBy: "views" | "people" | "sold", period: "7" | "30" | "all") =>
    buildTopProducts({ catalog, views, sales, period, sortBy, now }).map((r) => r.slug);

  assert.deepEqual(by("views", "all"), ["a", "b", "c"]);
  assert.deepEqual(by("views", "7"), ["b", "a", "c"]);
  assert.deepEqual(by("people", "all"), ["b", "a", "c"]);
  assert.deepEqual(by("sold", "30"), ["c", "a", "b"]); // the October sale is outside 30 days
  const all = buildTopProducts({ catalog, views, sales, period: "all", sortBy: "sold", now });
  assert.equal(all.find((r) => r.slug === "b")!.sold, 1); // matched by title
  assert.equal(all.find((r) => r.slug === "c")!.revenue, 4000);
});
