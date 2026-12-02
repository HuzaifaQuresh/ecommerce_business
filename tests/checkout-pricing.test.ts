import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CheckoutError,
  computeServerTotals,
  describeOrderDbError,
  normaliseCartLines,
  priceCartLines,
  subtotalOf,
  voucherDiscount,
  type CatalogProduct,
} from "../src/lib/checkout-pricing";
import type { CheckoutConfig } from "../src/types/commerce";

const catalog: Record<string, CatalogProduct> = {
  "tysh-lwd2": {
    id: "a",
    slug: "tysh-lwd2",
    title: "Lock",
    price_pkr: 29299,
    availability: "in_stock",
    stock: 5,
    image_url: null,
  },
  "tysh-cm06": {
    id: "b",
    slug: "tysh-cm06",
    title: "Camera",
    price_pkr: 10999,
    availability: "on_demand",
    stock: 0,
    image_url: null,
  },
  "quote-only": {
    id: "c",
    slug: "quote-only",
    title: "PLC",
    price_pkr: 0,
    availability: "in_stock",
    stock: 3,
    image_url: null,
  },
  "old-item": {
    id: "d",
    slug: "old-item",
    title: "Old",
    price_pkr: 100,
    availability: "obsolete",
    stock: 3,
    image_url: null,
  },
};
const lookup = (s: string) => catalog[s];

const config: CheckoutConfig = {
  tax_rate_pct: 17,
  tax_label: "GST",
  free_shipping_min_pkr: 15000,
  cod_handling_fee_pkr: 0,
  payment_methods: [
    { id: "cod", label: "COD", enabled: true, fee_pkr: 0, fee_pct: 0 } as never,
    { id: "card", label: "Card", enabled: true, fee_pkr: 0, fee_pct: 2 } as never,
    { id: "bank", label: "Bank", enabled: false, fee_pkr: 0, fee_pct: 0 } as never,
  ],
  delivery_methods: [
    { id: "standard", label: "Standard", enabled: true, charge_pkr: 250 } as never,
    { id: "express", label: "Express", enabled: false, charge_pkr: 600 } as never,
  ],
};

test("browser prices are ignored: catalogue price is used", () => {
  const lines = normaliseCartLines([{ slug: "tysh-lwd2", quantity: 2, price_pkr: 1 } as never]);
  const priced = priceCartLines(lines, lookup);
  assert.equal(priced[0].price_pkr, 29299);
  assert.equal(subtotalOf(priced), 58598);
});

test("duplicate cart lines are merged; quantity limits enforced", () => {
  const lines = normaliseCartLines([
    { slug: "TYSH-LWD2", quantity: 2 },
    { slug: "tysh-lwd2", quantity: 3 },
  ]);
  assert.deepEqual(lines, [{ slug: "tysh-lwd2", quantity: 5 }]);
  assert.throws(() => normaliseCartLines([{ slug: "x", quantity: 0 }]), CheckoutError);
  assert.throws(() => normaliseCartLines([{ slug: "x", quantity: 1.5 }]), CheckoutError);
  assert.throws(() => normaliseCartLines([{ slug: "x", quantity: 100 }]), CheckoutError);
  assert.throws(() => normaliseCartLines([]), CheckoutError);
});

test("unknown, obsolete and price-on-request products are rejected", () => {
  assert.throws(() => priceCartLines([{ slug: "nope", quantity: 1 }], lookup), CheckoutError);
  assert.throws(() => priceCartLines([{ slug: "old-item", quantity: 1 }], lookup), CheckoutError);
  assert.throws(() => priceCartLines([{ slug: "quote-only", quantity: 1 }], lookup), CheckoutError);
});

test("only in-stock products reserve stock", () => {
  const priced = priceCartLines(
    [
      { slug: "tysh-lwd2", quantity: 1 },
      { slug: "tysh-cm06", quantity: 1 },
    ],
    lookup,
  );
  assert.equal(priced[0].track_stock, true);
  assert.equal(priced[0].seed_stock, 5);
  assert.equal(priced[1].track_stock, false);
});

test("voucher rules: expiry, usage, minimum and cap at subtotal", () => {
  const base = {
    is_active: true,
    expires_at: null,
    max_uses: 10,
    used_count: 0,
    min_order_pkr: 1000,
    discount_flat_pkr: 0,
    discount_pct: 10,
  };
  assert.deepEqual(voucherDiscount(base, 20000), { ok: true, discount: 2000 });
  assert.equal(voucherDiscount({ ...base, used_count: 10 }, 20000).ok, false);
  assert.equal(voucherDiscount({ ...base, expires_at: "2000-01-01" }, 20000).ok, false);
  assert.equal(voucherDiscount(base, 500).ok, false);
  assert.equal(voucherDiscount({ ...base, is_active: false }, 20000).ok, false);
  assert.deepEqual(
    voucherDiscount({ ...base, discount_pct: 0, discount_flat_pkr: 5000, min_order_pkr: 0 }, 3000),
    { ok: true, discount: 3000 },
  );
});

test("totals: disabled delivery / payment methods are rejected", () => {
  assert.throws(
    () =>
      computeServerTotals({
        subtotal: 1000,
        discount: 0,
        deliveryMethodId: "express",
        paymentMethodId: "cod",
        config,
      }),
    CheckoutError,
  );
  assert.throws(
    () =>
      computeServerTotals({
        subtotal: 1000,
        discount: 0,
        deliveryMethodId: "standard",
        paymentMethodId: "bank",
        config,
      }),
    CheckoutError,
  );
});

test("totals: shipping, tax and card fee computed on the server", () => {
  const t = computeServerTotals({
    subtotal: 10000,
    discount: 0,
    deliveryMethodId: "standard",
    paymentMethodId: "card",
    config,
  });
  assert.equal(t.shipping, 250);
  assert.equal(t.tax, 1700);
  assert.equal(t.payment_fee, 200);
  assert.equal(t.total, 10000 + 250 + 1700 + 200);
  const free = computeServerTotals({
    subtotal: 20000,
    discount: 0,
    deliveryMethodId: "standard",
    paymentMethodId: "cod",
    config,
  });
  assert.equal(free.shipping, 0);
  // Same arithmetic as public.create_order_secure (subtotal - discount + shipping + tax + fee).
  assert.equal(free.total, 20000 - 0 + 0 + free.tax + free.payment_fee);
});

test("database errors become friendly messages", () => {
  assert.match(describeOrderDbError("INSUFFICIENT_STOCK:tysh-lwd2:2"), /Only 2 left/);
  assert.match(describeOrderDbError("VOUCHER_USED_UP"), /fully used/);
  assert.match(describeOrderDbError("something else"), /Could not place/);
});
