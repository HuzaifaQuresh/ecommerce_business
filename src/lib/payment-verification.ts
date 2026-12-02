/**
 * Decide whether a Stripe PaymentIntent really pays a given order (pure; unit-tested).
 * Used by the signed webhook — the only place that marks an order as paid.
 */
export type OrderPaymentView = {
  id: string;
  total_pkr: number | string;
  currency: string | null;
  payment_method: string;
  payment_status: string;
  stripe_payment_intent_id: string | null;
};

export type IntentView = {
  id: string;
  amount: number;
  amount_received: number;
  currency: string;
  status: string;
  metadata?: Record<string, string> | null;
};

export type PaymentDecision =
  { action: "mark_paid" } | { action: "already_paid" } | { action: "reject"; reason: string };

export function decideIntentSucceeded(
  order: OrderPaymentView,
  intent: IntentView,
): PaymentDecision {
  if (order.payment_status === "paid") return { action: "already_paid" };
  if (intent.status !== "succeeded") return { action: "reject", reason: "intent not succeeded" };
  if (intent.metadata?.order_id && intent.metadata.order_id !== order.id) {
    return { action: "reject", reason: "order id mismatch" };
  }
  if (!order.stripe_payment_intent_id || order.stripe_payment_intent_id !== intent.id) {
    return { action: "reject", reason: "intent is not the one recorded for this order" };
  }
  if (order.payment_method !== "card") return { action: "reject", reason: "not a card order" };
  if ((order.currency || "PKR").toUpperCase() !== "PKR" || intent.currency !== "pkr") {
    return { action: "reject", reason: "currency mismatch" };
  }
  const expected = Math.round(Number(order.total_pkr) * 100);
  if (intent.amount_received !== expected) {
    return {
      action: "reject",
      reason: `amount mismatch (expected ${expected}, received ${intent.amount_received})`,
    };
  }
  return { action: "mark_paid" };
}
