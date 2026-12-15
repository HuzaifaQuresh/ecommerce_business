import { buildWhatsAppUrl } from "@/lib/whatsapp";

/** Warn the owner when an "In stock" product drops to this many units or fewer after an order. */
export const LOW_STOCK_ALERT_QTY = 3;

export type OrderAlertLine = {
  title: string;
  slug: string;
  quantity: number;
  price_pkr: number;
  /** Units left after this order (in-stock products only). */
  stock_left?: number | null;
};

export type OrderAlertInput = {
  id: string;
  customer_name: string;
  phone: string;
  email?: string | null;
  address: string;
  city: string;
  total_pkr: number;
  payment_method?: string | null;
  delivery_method?: string | null;
};

const rs = (n: number) => `Rs ${Math.round(Number(n) || 0).toLocaleString("en-PK")}`;

export function lowStockLines(lines: OrderAlertLine[]): OrderAlertLine[] {
  return lines.filter(
    (l) => typeof l.stock_left === "number" && l.stock_left <= LOW_STOCK_ALERT_QTY,
  );
}

/** Subject + plain-text body of the "new order" email sent to every admin. */
export function buildOrderAlert(
  order: OrderAlertInput,
  lines: OrderAlertLine[],
  origin = "https://smartzone.pk",
): { subject: string; body: string } {
  const ref = order.id.slice(0, 8).toUpperCase();
  const low = lowStockLines(lines);
  const pay = order.payment_method === "cod" ? "Cash on delivery" : order.payment_method || "—";
  const wa = buildWhatsAppUrl(
    order.phone,
    `Assalam o Alaikum ${order.customer_name}, SmartZone here about your order #${ref}.`,
  );
  const body = [
    `New order #${ref} — ${rs(order.total_pkr)} (${pay})`,
    "",
    `Customer: ${order.customer_name}`,
    `Phone: ${order.phone}`,
    order.email ? `Email: ${order.email}` : "",
    `Address: ${order.address}, ${order.city}`,
    wa ? `WhatsApp the customer: ${wa}` : "",
    "",
    "Items:",
    ...lines.map((l) => `- ${l.quantity} × ${l.title} — ${rs(l.price_pkr * l.quantity)}`),
    "",
    low.length
      ? [
          "LOW STOCK — please restock:",
          ...low.map((l) =>
            l.stock_left! <= 0
              ? `- ${l.title}: SOLD OUT (now hidden from the shop)`
              : `- ${l.title}: only ${l.stock_left} left`,
          ),
          "",
        ].join("\n")
      : "",
    `Open the order: ${origin}/admin/orders`,
  ]
    .filter((line, i, all) => line !== "" || all[i - 1] !== "")
    .join("\n");
  const subject = `New order #${ref} — ${rs(order.total_pkr)}${low.length ? " · low stock" : ""}`;
  return { subject, body };
}
