/**
 * POST /api/stripe-webhook — Stripe → SmartZone payment events.
 *
 * Signature is verified with STRIPE_WEBHOOK_SECRET (Stripe dashboard → Developers → Webhooks).
 * Handlers are idempotent: Stripe may deliver the same event more than once.
 */
import { decideIntentSucceeded, type OrderPaymentView } from "@/lib/payment-verification";

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function handleStripeWebhook(request: Request): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "Method not allowed" });

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[stripe-webhook] STRIPE_WEBHOOK_SECRET is not set");
    return json(503, { error: "Webhook not configured" });
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return json(400, { error: "Missing signature" });

  const payload = await request.text();
  if (payload.length > 512 * 1024) return json(413, { error: "Payload too large" });

  const { getStripe } = await import("@/api/stripe");
  const stripe = getStripe();
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(payload, signature, secret);
  } catch {
    return json(400, { error: "Invalid signature" });
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const intent = event.data.object as {
    id: string;
    amount: number;
    amount_received: number;
    currency: string;
    status: string;
    metadata?: Record<string, string>;
    payment_intent?: string;
    refunded?: boolean;
  };

  const loadOrderByIntent = async (intentId: string) => {
    const { data } = await supabaseAdmin
      .from("orders")
      .select(
        "id, total_pkr, currency, payment_method, payment_status, status, stripe_payment_intent_id",
      )
      .eq("stripe_payment_intent_id", intentId)
      .maybeSingle();
    return data as unknown as (OrderPaymentView & { status: string }) | null;
  };

  switch (event.type) {
    case "payment_intent.succeeded": {
      const order = await loadOrderByIntent(intent.id);
      if (!order) {
        console.error("[stripe-webhook] no order for intent", intent.id);
        return json(200, { received: true, ignored: "unknown intent" });
      }
      const decision = decideIntentSucceeded(order, intent);
      if (decision.action === "already_paid") return json(200, { received: true, duplicate: true });
      if (decision.action === "reject") {
        console.error("[stripe-webhook] payment not applied:", order.id, decision.reason);
        await supabaseAdmin
          .from("orders")
          .update({
            admin_notes: `Payment check failed (${decision.reason}) — review in Stripe.`,
          } as never)
          .eq("id", order.id);
        return json(200, { received: true, applied: false });
      }
      // Conditional update = idempotent even if two deliveries race.
      await supabaseAdmin
        .from("orders")
        .update({
          payment_status: "paid",
          paid_at: new Date().toISOString(),
          ...(order.status === "pending" ? { status: "processing" } : {}),
        } as never)
        .eq("id", order.id)
        .neq("payment_status", "paid");
      return json(200, { received: true, applied: true });
    }

    case "payment_intent.payment_failed": {
      const order = await loadOrderByIntent(intent.id);
      if (order && order.payment_status !== "paid") {
        await supabaseAdmin
          .from("orders")
          .update({ payment_status: "failed" } as never)
          .eq("id", order.id)
          .neq("payment_status", "paid");
      }
      return json(200, { received: true });
    }

    case "charge.refunded": {
      // Only a full refund changes the order; partial refunds are handled by staff.
      const intentId = intent.payment_intent;
      if (intentId && intent.refunded === true) {
        await supabaseAdmin
          .from("orders")
          .update({ payment_status: "refunded" } as never)
          .eq("stripe_payment_intent_id", intentId);
      }
      return json(200, { received: true });
    }

    default:
      return json(200, { received: true, ignored: event.type });
  }
}
