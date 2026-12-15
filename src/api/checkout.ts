import { createServerFn } from "@tanstack/react-start";
import type { OrderRow } from "@/types/commerce";

/**
 * Secure order placement (Phase 1 / SEC-03).
 *
 * The browser sends only: who to deliver to, product slugs + quantities, voucher code,
 * delivery and payment method, and an idempotency key. Everything that costs money is
 * recomputed here, then written in ONE database transaction by public.create_order_secure()
 * (stock reservation, voucher use, order + items).
 */
export type PlaceOrderRequest = {
  idempotency_key: string;
  customer: {
    customer_name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    province?: string;
    postal_code?: string;
    landmark?: string;
  };
  items: { slug: string; quantity: number }[];
  voucher_code?: string | null;
  delivery_method: string;
  payment_method: string;
};

function str(v: unknown, max: number, field: string, required = true): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new Error(`${field} is required`);
  if (s.length > max) throw new Error(`${field} is too long`);
  return s;
}

function validateRequest(d: PlaceOrderRequest): PlaceOrderRequest {
  if (!d || typeof d !== "object") throw new Error("Invalid order");
  const key = str(d.idempotency_key, 100, "Checkout id");
  if (!/^[A-Za-z0-9-]{8,100}$/.test(key)) throw new Error("Invalid checkout id");
  const c = d.customer ?? ({} as PlaceOrderRequest["customer"]);
  const email = str(c.email, 254, "Email");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email");
  return {
    idempotency_key: key,
    customer: {
      customer_name: str(c.customer_name, 120, "Name"),
      email,
      phone: str(c.phone, 30, "Phone"),
      address: str(c.address, 500, "Address"),
      city: str(c.city, 80, "City"),
      province: str(c.province, 80, "Province", false),
      postal_code: str(c.postal_code, 20, "Postal code", false),
      landmark: str(c.landmark, 200, "Landmark", false),
    },
    items: Array.isArray(d.items) ? d.items : [],
    voucher_code: d.voucher_code ? str(d.voucher_code, 40, "Voucher", false) : null,
    delivery_method: str(d.delivery_method, 40, "Delivery method"),
    payment_method: str(d.payment_method, 40, "Payment method"),
  };
}

export const placeOrderSecure = createServerFn({ method: "POST" })
  .validator((d: PlaceOrderRequest) => validateRequest(d))
  .handler(async ({ data }): Promise<{ order: OrderRow; existing: boolean }> => {
    const { requireUser } = await import("@/lib/server-auth");
    const user = await requireUser();

    const {
      CheckoutError,
      normaliseCartLines,
      priceCartLines,
      subtotalOf,
      voucherDiscount,
      computeServerTotals,
      describeOrderDbError,
      advancePaymentMessage,
    } = await import("@/lib/checkout-pricing");
    const { fetchProducts } = await import("@/api/products");
    const { fetchCheckoutConfig } = await import("@/api/settings");
    const { estimateDeliveryDate } = await import("@/lib/order-fulfillment");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    try {
      // 1. Authoritative prices from the server catalogue (built-in list + database).
      const lines = normaliseCartLines(data.items);
      const catalog = await fetchProducts();
      const bySlug = new Map(catalog.map((p) => [String(p.slug).toLowerCase(), p]));
      const priced = priceCartLines(lines, (slug) => {
        const p = bySlug.get(slug);
        return p
          ? {
              id: String(p.id),
              slug: p.slug,
              title: p.title,
              price_pkr: Number(p.price_pkr),
              availability: p.availability,
              stock: Number(p.stock),
              image_url: p.image_url ?? null,
            }
          : null;
      });
      const subtotal = subtotalOf(priced);

      // Imported-to-order products are paid in advance: no cash on delivery.
      const advanceOnly = lines
        .map((l) => bySlug.get(l.slug))
        .filter((p) => p?.advance_only)
        .map((p) => p!.title);
      if (advanceOnly.length && data.payment_method === "cod") {
        throw new CheckoutError(advancePaymentMessage(advanceOnly));
      }

      // 2. Voucher — database only (never the demo list).
      let discount = 0;
      let voucherCode: string | null = null;
      if (data.voucher_code) {
        const code = data.voucher_code.toUpperCase();
        const { data: v, error } = await supabaseAdmin
          .from("vouchers")
          .select("*")
          .eq("code", code)
          .maybeSingle();
        if (error) throw new CheckoutError("Could not check the voucher. Please try again.");
        if (!v) throw new CheckoutError("Invalid voucher code");
        const res = voucherDiscount(v as never, subtotal);
        if (!res.ok) throw new CheckoutError(res.message);
        discount = res.discount;
        voucherCode = code;
      }

      // 3. Totals with the admin checkout settings.
      const config = await fetchCheckoutConfig();
      const totals = computeServerTotals({
        subtotal,
        discount,
        deliveryMethodId: data.delivery_method,
        paymentMethodId: data.payment_method,
        config,
      });

      // 4. One transaction: stock + voucher + order + items.
      const expected = estimateDeliveryDate(totals.delivery_method, new Date());
      const { data: result, error: rpcError } = await supabaseAdmin.rpc(
        "create_order_secure" as never,
        {
          p_user_id: user.userId,
          p_idempotency_key: data.idempotency_key,
          p_order: {
            ...data.customer,
            subtotal_pkr: totals.subtotal,
            discount_pkr: totals.discount,
            shipping_pkr: totals.shipping,
            tax_pkr: totals.tax,
            payment_fee_pkr: totals.payment_fee,
            total_pkr: totals.total,
            delivery_method: totals.delivery_method,
            payment_method: totals.payment_method,
            expected_delivery_at: expected.toISOString(),
          },
          p_items: priced,
          p_voucher_code: voucherCode,
        } as never,
      );
      if (rpcError) {
        console.error("create_order_secure failed:", rpcError.message);
        throw new CheckoutError(describeOrderDbError(rpcError.message));
      }

      const orderId = (result as { order_id?: string } | null)?.order_id;
      if (!orderId) throw new CheckoutError("Could not place your order. Please try again.");
      const { data: order, error: readError } = await supabaseAdmin
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .eq("user_id", user.userId)
        .single();
      if (readError || !order)
        throw new CheckoutError("Order placed, but could not be loaded. Check My orders.");

      const existing = Boolean((result as { existing?: boolean }).existing);
      if (!existing) {
        // Tell the shop owner straight away (email to every admin; low-stock warning included).
        // Never blocks or fails the customer's order.
        try {
          const { buildOrderAlert } = await import("@/lib/order-alert");
          const { notifyAdmins } = await import("@/lib/send-admin-email");
          const o = order as unknown as OrderRow;
          const alert = buildOrderAlert(
            o,
            priced.map((l) => ({
              title: l.title,
              slug: l.slug,
              quantity: l.quantity,
              price_pkr: l.price_pkr,
              stock_left: l.track_stock ? l.seed_stock - l.quantity : null,
            })),
          );
          await notifyAdmins({ ...alert, replyTo: o.email || undefined });
        } catch (notifyError) {
          console.warn("order alert skipped", notifyError);
        }
      }

      return {
        order: order as unknown as OrderRow,
        existing,
      };
    } catch (err) {
      if (err instanceof CheckoutError) throw new Error(err.message);
      throw err;
    }
  });
