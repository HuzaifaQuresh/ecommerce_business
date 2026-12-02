import { test } from "node:test";
import assert from "node:assert/strict";
import { decideIntentSucceeded } from "../src/lib/payment-verification";

const order = {
  id: "11111111-1111-1111-1111-111111111111",
  total_pkr: "12550.00",
  currency: "PKR",
  payment_method: "card",
  payment_status: "awaiting_payment",
  stripe_payment_intent_id: "pi_123",
};
const intent = {
  id: "pi_123",
  amount: 1255000,
  amount_received: 1255000,
  currency: "pkr",
  status: "succeeded",
  metadata: { order_id: order.id },
};

test("matching intent marks the order paid", () => {
  assert.deepEqual(decideIntentSucceeded(order, intent), { action: "mark_paid" });
});

test("duplicate webhook delivery is a no-op", () => {
  assert.deepEqual(decideIntentSucceeded({ ...order, payment_status: "paid" }, intent), {
    action: "already_paid",
  });
});

test("underpayment is rejected", () => {
  const r = decideIntentSucceeded(order, { ...intent, amount_received: 100 });
  assert.equal(r.action, "reject");
});

test("intent for another order is rejected", () => {
  assert.equal(
    decideIntentSucceeded(order, { ...intent, metadata: { order_id: "other" } }).action,
    "reject",
  );
  assert.equal(
    decideIntentSucceeded({ ...order, stripe_payment_intent_id: "pi_other" }, intent).action,
    "reject",
  );
});

test("wrong currency or non-card order is rejected", () => {
  assert.equal(decideIntentSucceeded(order, { ...intent, currency: "usd" }).action, "reject");
  assert.equal(decideIntentSucceeded({ ...order, payment_method: "cod" }, intent).action, "reject");
});
