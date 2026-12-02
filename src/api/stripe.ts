import { createServerFn } from "@tanstack/react-start";
import Stripe from "stripe";

let stripe: Stripe | null = null;
export function getStripe(): Stripe {
  if (!stripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("Card payments are not configured yet.");
    stripe = new Stripe(key);
  }
  return stripe;
}

/** Stripe uses the smallest currency unit; PKR orders are whole rupees. */
export function pkrToStripeAmount(totalPkr: number | string): number {
  return Math.round(Number(totalPkr) * 100);
}

const REUSABLE_STATUSES = new Set([
  "requires_payment_method",
  "requires_confirmation",
  "requires_action",
  "processing",
]);

/**
 * Create (or reuse) the PaymentIntent for one of the caller's card orders.
 * The amount is read from the server-priced order row — never from the browser.
 */
export const createPaymentIntent = createServerFn({ method: "POST" })
  .validator((d: { order_id: string }) => {
    const id = String(d?.order_id ?? "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid order");
    return { order_id: id };
  })
  .handler(async ({ data }) => {
    const { requireUser } = await import("@/lib/server-auth");
    const user = await requireUser();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select(
        "id, user_id, total_pkr, currency, payment_method, payment_status, status, stripe_payment_intent_id",
      )
      .eq("id", data.order_id)
      .eq("user_id", user.userId)
      .maybeSingle();
    if (error || !order) throw new Error("Order not found");

    const o = order as unknown as {
      id: string;
      total_pkr: number;
      currency: string | null;
      payment_method: string;
      payment_status: string;
      status: string;
      stripe_payment_intent_id: string | null;
    };
    if (o.payment_method !== "card") throw new Error("This order is not a card payment");
    if (o.payment_status === "paid") throw new Error("This order is already paid");
    if (o.status === "cancelled") throw new Error("This order was cancelled");
    if ((o.currency || "PKR").toUpperCase() !== "PKR") throw new Error("Unsupported currency");
    const amount = pkrToStripeAmount(o.total_pkr);
    if (!Number.isInteger(amount) || amount <= 0) throw new Error("Invalid order total");

    const s = getStripe();

    // Reuse the existing intent so a refresh / double click never creates a second charge.
    if (o.stripe_payment_intent_id) {
      const existing = await s.paymentIntents.retrieve(o.stripe_payment_intent_id);
      if (existing.status === "succeeded") throw new Error("This order is already paid");
      if (
        REUSABLE_STATUSES.has(existing.status) &&
        existing.amount === amount &&
        existing.currency === "pkr" &&
        existing.client_secret
      ) {
        return { clientSecret: existing.client_secret };
      }
    }

    const intent = await s.paymentIntents.create(
      {
        amount,
        currency: "pkr",
        automatic_payment_methods: { enabled: true },
        metadata: { order_id: o.id, user_id: user.userId },
        description: `SmartZone order ${o.id.slice(0, 8).toUpperCase()}`,
      },
      // Same order + amount → Stripe returns the same intent instead of a new one.
      { idempotencyKey: `smartzone-order-${o.id}-${amount}` },
    );

    // Record the intent only if none is stored yet (first writer wins).
    const { data: updated } = await supabaseAdmin
      .from("orders")
      .update({ stripe_payment_intent_id: intent.id, payment_status: "awaiting_payment" } as never)
      .eq("id", o.id)
      .or(`stripe_payment_intent_id.is.null,stripe_payment_intent_id.eq.${intent.id}`)
      .select("id");
    if (!updated?.length) {
      // A concurrent request stored a different intent first: return that one and cancel ours,
      // so only one payment can ever be collected for this order.
      const { data: fresh } = await supabaseAdmin
        .from("orders")
        .select("stripe_payment_intent_id")
        .eq("id", o.id)
        .maybeSingle();
      const winnerId = (fresh as { stripe_payment_intent_id?: string | null } | null)
        ?.stripe_payment_intent_id;
      if (winnerId && winnerId !== intent.id) {
        await s.paymentIntents.cancel(intent.id).catch(() => undefined);
        const winner = await s.paymentIntents.retrieve(winnerId);
        if (winner.client_secret) return { clientSecret: winner.client_secret };
      }
    }

    if (!intent.client_secret) throw new Error("Could not start the payment");
    return { clientSecret: intent.client_secret };
  });
