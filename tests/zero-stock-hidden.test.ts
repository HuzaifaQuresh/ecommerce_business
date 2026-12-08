import { test } from "node:test";
import assert from "node:assert/strict";
import { isSoldOutInStock } from "../src/lib/storefront-visibility";
import { CheckoutError, priceCartLines } from "../src/lib/checkout-pricing";

test("in-stock product with 0 left is hidden", () => {
  assert.equal(isSoldOutInStock({ availability: "in_stock", stock: 0 }), true);
  assert.equal(isSoldOutInStock({ availability: "in_stock", stock: null }), true);
  assert.equal(isSoldOutInStock({ availability: null, stock: 0 }), true);
});

test("in-stock product with units left stays visible", () => {
  assert.equal(isSoldOutInStock({ availability: "in_stock", stock: 1 }), false);
});

test("on-demand and coming-soon products stay visible even at 0 stock", () => {
  assert.equal(isSoldOutInStock({ availability: "on_demand", stock: 0 }), false);
  assert.equal(isSoldOutInStock({ availability: "coming_soon", stock: 0 }), false);
});

test("checkout refuses a product that is no longer in the shop", () => {
  assert.throws(
    () => priceCartLines([{ slug: "sold-out-item", quantity: 1 }], () => null),
    (e: unknown) => e instanceof CheckoutError && /out of stock/.test((e as Error).message),
  );
});
