/**
 * Server-side checkout pricing (pure — no I/O, unit-tested in tests/checkout-pricing.test.ts).
 *
 * The browser only sends WHAT it wants (product slug + quantity, voucher code, delivery and
 * payment method). Prices, discounts and totals are always recomputed here from the catalogue
 * and the admin checkout settings.
 */
import { computeCheckoutTotals } from "@/lib/checkout-totals";
import type { CheckoutConfig, CheckoutTotals, Voucher } from "@/types/commerce";

export class CheckoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CheckoutError";
  }
}

/** Shown when the cart holds an "advance payment only" product and cash on delivery was chosen. */
export function advancePaymentMessage(titles: string[]): string {
  const names = titles.slice(0, 2).join(", ") + (titles.length > 2 ? " and others" : "");
  return `${names} must be paid in advance. Please choose bank transfer, JazzCash, Easypaisa or card instead of cash on delivery.`;
}

export const MAX_LINE_QTY = 99;
export const MAX_CART_LINES = 50;

export type CartRequestLine = { slug: string; quantity: number };

export type CatalogProduct = {
  id: string;
  slug: string;
  title: string;
  price_pkr: number;
  availability: string;
  stock: number;
  image_url: string | null;
};

export type PricedLine = {
  product_id: string;
  slug: string;
  title: string;
  price_pkr: number;
  quantity: number;
  image_url: string | null;
  /** In-stock products reserve inventory; on-demand / coming-soon do not. */
  track_stock: boolean;
  /** Catalogue stock used to create the inventory row the first time a product is ordered. */
  seed_stock: number;
};

/** Merge duplicate slugs and validate quantities. */
export function normaliseCartLines(lines: unknown): CartRequestLine[] {
  if (!Array.isArray(lines) || lines.length === 0) throw new CheckoutError("Your cart is empty.");
  if (lines.length > MAX_CART_LINES)
    throw new CheckoutError("Too many different items in one order.");
  const merged = new Map<string, number>();
  for (const raw of lines) {
    const slug = String((raw as CartRequestLine)?.slug ?? "")
      .trim()
      .toLowerCase();
    const qty = Number((raw as CartRequestLine)?.quantity);
    if (!slug || slug.length > 200) throw new CheckoutError("A product in your cart is invalid.");
    if (!Number.isInteger(qty) || qty < 1)
      throw new CheckoutError("Invalid quantity in your cart.");
    merged.set(slug, (merged.get(slug) ?? 0) + qty);
  }
  return [...merged.entries()].map(([slug, quantity]) => {
    if (quantity > MAX_LINE_QTY) {
      throw new CheckoutError(`Maximum ${MAX_LINE_QTY} units per product per order.`);
    }
    return { slug, quantity };
  });
}

/** Look every line up in the server catalogue and attach the authoritative price. */
export function priceCartLines(
  lines: CartRequestLine[],
  lookup: (slug: string) => CatalogProduct | null | undefined,
): PricedLine[] {
  return lines.map((line) => {
    const product = lookup(line.slug);
    if (!product) {
      throw new CheckoutError(
        `“${line.slug}” is out of stock or no longer available. Please remove it from your cart.`,
      );
    }
    if (product.availability === "obsolete" || product.availability === "coming_soon") {
      throw new CheckoutError(`“${product.title}” cannot be ordered right now.`);
    }
    const price = Math.round(Number(product.price_pkr));
    if (!Number.isFinite(price) || price <= 0) {
      throw new CheckoutError(`“${product.title}” is price-on-request — please ask for a quote.`);
    }
    return {
      product_id: product.id,
      slug: product.slug,
      title: product.title,
      price_pkr: price,
      quantity: line.quantity,
      image_url: product.image_url,
      track_stock: product.availability === "in_stock",
      seed_stock: Math.max(0, Math.floor(Number(product.stock) || 0)),
    };
  });
}

export function subtotalOf(lines: Pick<PricedLine, "price_pkr" | "quantity">[]): number {
  return lines.reduce((sum, l) => sum + l.price_pkr * l.quantity, 0);
}

/** Same rules the storefront shows; final enforcement (max uses) happens in the DB transaction. */
export function voucherDiscount(
  v: Pick<
    Voucher,
    | "expires_at"
    | "max_uses"
    | "used_count"
    | "min_order_pkr"
    | "discount_flat_pkr"
    | "discount_pct"
    | "is_active"
  >,
  subtotal: number,
  now = new Date(),
): { ok: true; discount: number } | { ok: false; message: string } {
  if (!v.is_active) return { ok: false, message: "Invalid voucher code" };
  if (v.expires_at && new Date(v.expires_at) < now)
    return { ok: false, message: "Voucher expired" };
  if (v.max_uses != null && v.used_count >= v.max_uses) {
    return { ok: false, message: "Voucher fully redeemed" };
  }
  if (subtotal < Number(v.min_order_pkr)) {
    return {
      ok: false,
      message: `Minimum order ${Number(v.min_order_pkr).toLocaleString()} PKR required`,
    };
  }
  let discount = Math.round(Number(v.discount_flat_pkr) || 0);
  if (v.discount_pct > 0) {
    discount = Math.max(discount, Math.round(subtotal * (v.discount_pct / 100)));
  }
  return { ok: true, discount: Math.min(Math.max(0, discount), subtotal) };
}

/** Delivery + payment method must be enabled in admin settings; totals use the shared formula. */
export function computeServerTotals(input: {
  subtotal: number;
  discount: number;
  deliveryMethodId: string;
  paymentMethodId: string;
  config: CheckoutConfig;
}): CheckoutTotals & { delivery_method: string; payment_method: string } {
  const { config } = input;
  const delivery = config.delivery_methods.find(
    (d) => d.id === input.deliveryMethodId && d.enabled,
  );
  if (!delivery) throw new CheckoutError("Please choose an available delivery option.");
  const payment = config.payment_methods.find((p) => p.id === input.paymentMethodId && p.enabled);
  if (!payment) throw new CheckoutError("Please choose an available payment method.");

  const totals = computeCheckoutTotals({
    subtotal: input.subtotal,
    discount: input.discount,
    deliveryCharge: Math.round(Number(delivery.charge_pkr) || 0),
    taxRatePct: config.tax_rate_pct,
    paymentMethodId: payment.id,
    paymentMethods: config.payment_methods,
    freeShippingMinPkr: config.free_shipping_min_pkr,
    codHandlingFeePkr: config.cod_handling_fee_pkr,
  });
  return { ...totals, delivery_method: delivery.id, payment_method: payment.id };
}

/** Friendly messages for errors raised by public.create_order_secure(). */
export function describeOrderDbError(message: string): string {
  const m = message || "";
  const stock = m.match(/INSUFFICIENT_STOCK:([^:]+):(\d+)/);
  if (stock) return `Only ${stock[2]} left of “${stock[1]}”. Please reduce the quantity.`;
  if (m.includes("VOUCHER_USED_UP")) return "This voucher has been fully used.";
  if (m.includes("VOUCHER_EXPIRED")) return "This voucher has expired.";
  if (m.includes("VOUCHER_MIN_ORDER")) return "Your order is below the voucher's minimum amount.";
  if (m.includes("VOUCHER_INVALID")) return "Invalid voucher code.";
  if (m.includes("EMPTY_CART")) return "Your cart is empty.";
  if (m.includes("TOTAL_MISMATCH"))
    return "Prices changed while you were checking out. Please review your cart.";
  return "Could not place your order. Please try again.";
}
