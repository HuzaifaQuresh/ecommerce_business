import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { estimateDeliveryDate } from "@/lib/order-fulfillment";
import { getMockOrderWithItems, MOCK_ORDERS_WITH_ITEMS, MOCK_ORDERS } from "@/lib/mock-data";
import type { ItemFulfillmentStatus, OrderStatus } from "@/lib/order-fulfillment";
import type { OrderItemRow, OrderRow, OrderWithItems } from "@/types/commerce";
import { decrementInventory, restoreInventory, stockEnforcedLines } from "@/lib/inventory";

function isDemoOrderId(id: string | undefined) {
  return Boolean(id && id.startsWith("mock-order-"));
}

function asOrderItems(value: unknown): OrderItemRow[] {
  return Array.isArray(value) ? (value as OrderItemRow[]) : [];
}

function asOrderWithItems(
  row: OrderRow & { items?: unknown; order_items?: unknown },
): OrderWithItems {
  const { order_items, items, ...order } = row;
  return {
    ...(order as OrderRow),
    items: asOrderItems(items ?? order_items),
  };
}

// Helper functions for Local Storage persistence fallback
function getLocalOrders(): OrderWithItems[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("nexus_local_orders");
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((row: OrderRow & { items?: unknown; order_items?: unknown }) =>
      asOrderWithItems(row),
    );
  } catch {
    return [];
  }
}

function saveLocalOrder(order: OrderWithItems) {
  if (typeof window === "undefined") return;
  try {
    const list = getLocalOrders();
    localStorage.setItem("nexus_local_orders", JSON.stringify([order, ...list]));
  } catch (err) {
    console.error("Failed to save local order", err);
  }
}

/** Created times of orders still waiting for the admin to confirm. */
export async function fetchPendingOrderCreatedAt(): Promise<string[]> {
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await supabase
    .from("orders")
    .select("created_at")
    .eq("status", "pending");
  if (error || !data) return [];
  return data.map((row) => row.created_at);
}

export async function fetchOrders(opts?: { userId?: string; email?: string }) {
  const local = getLocalOrders();
  const searchUserId = opts?.userId?.trim();
  const searchEmail = opts?.email?.trim().toLowerCase();

  const filteredLocal = local.filter((o) => {
    if (!searchUserId && !searchEmail) return true;
    const matchUser = Boolean(searchUserId && o.user_id === searchUserId);
    const matchEmail = Boolean(searchEmail && o.email?.toLowerCase() === searchEmail);
    return matchUser || matchEmail;
  });

  try {
    let q = supabase.from("orders").select("*").order("created_at", { ascending: false });
    if (searchUserId && searchEmail) {
      q = q.or(`user_id.eq.${searchUserId},email.ilike.${searchEmail}`);
    } else if (searchUserId) {
      q = q.eq("user_id", searchUserId);
    } else if (searchEmail) {
      q = q.ilike("email", searchEmail);
    }

    const { data, error } = await q;
    if (error) throw error;

    const dbOrders = (data ?? []) as OrderRow[];
    const merged = [...filteredLocal.filter((o) => !isDemoOrderId(o.id))];
    for (const dbo of dbOrders) {
      if (isDemoOrderId(dbo.id)) continue;
      if (!merged.some((o) => o.id === dbo.id)) {
        merged.push(dbo);
      }
    }
    merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return merged;
  } catch {
    if (isSupabaseConfigured()) {
      return filteredLocal.filter((o) => !isDemoOrderId(o.id));
    }
    const merged = [...filteredLocal];
    for (const mo of MOCK_ORDERS) {
      const matchUserId = searchUserId
        ? searchUserId === "demo-user-id-1234-5678" || searchUserId === mo.user_id
        : true;
      const matchEmail = searchEmail ? mo.email?.toLowerCase() === searchEmail : true;
      if ((matchUserId || matchEmail) && !merged.some((o) => o.id === mo.id)) {
        merged.push(mo);
      }
    }
    merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return merged;
  }
}

export async function fetchOrderWithItems(orderId: string): Promise<OrderWithItems | null> {
  if (!orderId) return null;
  const cleanId = orderId.trim();

  const local = getLocalOrders().find((o) => o.id.toLowerCase() === cleanId.toLowerCase());
  if (local) return local;

  try {
    const { data: order, error } = await supabase
      .from("orders")
      .select("*")
      .eq("id", cleanId)
      .maybeSingle();
    if (error) throw error;
    if (order) {
      const { data: items, error: iErr } = await supabase
        .from("order_items")
        .select("*")
        .eq("order_id", cleanId)
        .order("title");
      if (iErr) throw iErr;
      return asOrderWithItems({ ...(order as OrderRow), items: items ?? [] });
    }
  } catch (err) {
    console.warn("Failed to fetch order from Supabase:", err);
  }
  if (isSupabaseConfigured()) return null;
  return getMockOrderWithItems(cleanId);
}

export async function fetchOrdersWithItems(opts?: {
  userId?: string;
  email?: string;
}): Promise<OrderWithItems[]> {
  const isFiltered = Boolean(opts?.userId || opts?.email);
  const searchUserId = opts?.userId?.trim();
  const searchEmail = opts?.email?.trim().toLowerCase();
  const local = getLocalOrders();
  const filteredLocal = local.filter((o) => {
    if (!searchUserId && !searchEmail) return true;
    const matchUser = Boolean(searchUserId && o.user_id === searchUserId);
    const matchEmail = Boolean(searchEmail && o.email?.toLowerCase() === searchEmail);
    return matchUser || matchEmail;
  });

  try {
    let q = supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false });
    if (searchUserId && searchEmail) {
      q = q.or(`user_id.eq.${searchUserId},email.ilike.${searchEmail}`);
    } else if (searchUserId) {
      q = q.eq("user_id", searchUserId);
    } else if (searchEmail) {
      q = q.ilike("email", searchEmail);
    }

    const { data, error } = await q;
    if (error) throw error;

    const fromDb: OrderWithItems[] = (data ?? []).flatMap((row) => {
      const record = row as OrderRow & { order_items?: unknown; items?: unknown };
      if (isDemoOrderId(record.id)) return [];
      return [asOrderWithItems(record)];
    });

    const merged = [...filteredLocal.filter((o) => !isDemoOrderId(o.id))];
    for (const dbo of fromDb) {
      const existing = merged.findIndex((o) => o.id === dbo.id);
      if (existing === -1) merged.push(dbo);
      else if (!merged[existing].items.length && dbo.items.length) merged[existing] = dbo;
    }
    merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    if (merged.length) return merged;
    return isFiltered || isSupabaseConfigured() ? [] : MOCK_ORDERS_WITH_ITEMS;
  } catch {
    try {
      const orders = await fetchOrders(opts);
      if (!orders.length) {
        return isFiltered || isSupabaseConfigured() ? [] : MOCK_ORDERS_WITH_ITEMS;
      }
      const out: OrderWithItems[] = [];
      for (const o of orders) {
        const full = await fetchOrderWithItems(o.id);
        if (full) out.push(full);
      }
      if (out.length) return out;
    } catch {
      /* fall through */
    }
    return isFiltered || isSupabaseConfigured() ? [] : MOCK_ORDERS_WITH_ITEMS;
  }
}

export type PlaceOrderInput = {
  /** Stable per checkout attempt — the same key never creates two orders. */
  idempotency_key: string;
  customer_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province?: string;
  postal_code?: string;
  landmark?: string;
  voucher_code?: string | null;
  delivery_method: string;
  payment_method: string;
  /** Display-only figures used by the offline demo store; the live store recomputes everything. */
  display_totals?: {
    subtotal: number;
    discount: number;
    shipping: number;
    tax: number;
    payment_fee: number;
    total: number;
  };
  items: {
    product_id: string;
    product_slug: string;
    title: string;
    price_pkr: number;
    quantity: number;
    image_url?: string | null;
  }[];
};

/**
 * Place an order.
 * Live store: the server re-prices the cart and writes order + items + stock + voucher in one
 * transaction (src/api/checkout.ts → public.create_order_secure). Prices sent from the browser
 * are ignored.
 */
export async function placeOrder(input: PlaceOrderInput): Promise<OrderRow> {
  if (isSupabaseConfigured()) {
    const { placeOrderSecure } = await import("@/api/checkout");
    const { order } = await placeOrderSecure({
      data: {
        idempotency_key: input.idempotency_key,
        customer: {
          customer_name: input.customer_name,
          email: input.email,
          phone: input.phone,
          address: input.address,
          city: input.city,
          province: input.province,
          postal_code: input.postal_code,
          landmark: input.landmark,
        },
        items: input.items.map((i) => ({ slug: i.product_slug, quantity: i.quantity })),
        voucher_code: input.voucher_code ?? null,
        delivery_method: input.delivery_method,
        payment_method: input.payment_method,
      },
    });
    return order;
  }
  return placeLocalDemoOrder(input);
}

/** Offline demo store only (no Supabase configured): order kept in this browser. */
async function placeLocalDemoOrder(input: PlaceOrderInput): Promise<OrderRow> {
  const orderedAt = new Date();
  const expected = estimateDeliveryDate(input.delivery_method ?? "standard", orderedAt);
  const t = input.display_totals ?? {
    subtotal: input.items.reduce((s, i) => s + i.price_pkr * i.quantity, 0),
    discount: 0,
    shipping: 0,
    tax: 0,
    payment_fee: 0,
    total: input.items.reduce((s, i) => s + i.price_pkr * i.quantity, 0),
  };
  const stockLines = stockEnforcedLines(
    input.items.map((i) => ({ product_slug: i.product_slug, quantity: i.quantity })),
  );
  if (stockLines.length) await decrementInventory(stockLines);

  const createdId = "ord-" + Math.random().toString(36).substring(2, 11).toUpperCase();
  const createdOrder: OrderRow = {
    id: createdId,
    customer_name: input.customer_name,
    email: input.email,
    phone: input.phone,
    address: input.address,
    city: input.city,
    province: input.province ?? null,
    postal_code: input.postal_code ?? null,
    landmark: input.landmark ?? null,
    total_pkr: t.total,
    subtotal_pkr: t.subtotal,
    shipping_pkr: t.shipping,
    tax_pkr: t.tax,
    payment_fee_pkr: t.payment_fee,
    delivery_method: input.delivery_method ?? "standard",
    discount_pkr: t.discount,
    voucher_code: input.voucher_code ?? null,
    payment_method: input.payment_method,
    user_id: null,
    expected_delivery_at: expected.toISOString(),
    status: "pending",
    created_at: orderedAt.toISOString(),
    stock_adjusted: stockLines.length > 0,
  };
  saveLocalOrder({
    ...createdOrder,
    items: input.items.map((i, index) => ({
      id: `item-${createdId}-${index}`,
      order_id: createdId,
      product_id: i.product_id || null,
      title: i.title,
      price_pkr: i.price_pkr,
      quantity: i.quantity,
      fulfillment_status: "pending" as ItemFulfillmentStatus,
      expected_delivery_at: expected.toISOString(),
      image_url: i.image_url ?? null,
      product_slug: i.product_slug ?? null,
    })),
  });
  return createdOrder;
}

/** Give reserved stock back for a live order (staff only; safe to call twice). */
async function releaseOrderStock(orderId: string): Promise<void> {
  const { error } = await supabase.rpc(
    "release_order_stock" as never,
    { p_order_id: orderId } as never,
  );
  if (error) throw new Error(`Could not return stock for this order: ${error.message}`);
}

export async function updateOrderStatus(id: string, status: OrderStatus) {
  const restoreLinesFromOrder = async (order: OrderWithItems) => {
    if (status !== "cancelled") return;
    if (order.stock_adjusted === false) return;
    // Treat missing flag as true for older local orders that may have decremented
    const lines = stockEnforcedLines(
      (order.items ?? []).map((i) => ({
        product_slug: i.product_slug,
        quantity: i.quantity,
      })),
    );
    if (!lines.length) return;
    await restoreInventory(lines);
  };

  const localList = getLocalOrders();
  const idx = localList.findIndex((o) => o.id === id);
  if (idx !== -1) {
    const oldStatus = localList[idx].status;
    if (status === "cancelled" && oldStatus !== "cancelled") {
      await restoreLinesFromOrder(localList[idx]);
      localList[idx].stock_adjusted = false;
    }
    localList[idx].status = status;
    localStorage.setItem("nexus_local_orders", JSON.stringify(localList));

    const { writeAuditEvent } = await import("@/lib/audit");
    await writeAuditEvent({
      action: "ORDER_STATUS_CHANGE",
      oldValue: oldStatus,
      newValue: status,
      entityType: "order",
      entityId: id,
      summary: `Order status ${oldStatus} → ${status}`,
      metadata: {
        order_id: id,
        total_pkr: localList[idx].total_pkr,
        payment_method: localList[idx].payment_method,
        customer_name: localList[idx].customer_name,
      },
    });
    return;
  }

  if (status === "cancelled") {
    const { data: orderRow } = await supabase
      .from("orders")
      .select("id, status")
      .eq("id", id)
      .maybeSingle();
    if (orderRow && orderRow.status !== "cancelled") {
      await releaseOrderStock(id);
    }
  }

  const { error } = await supabase.from("orders").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function updateOrderTracking(
  id: string,
  patch: { tracking_number?: string; expected_delivery_at?: string; admin_notes?: string },
) {
  const localList = getLocalOrders();
  const idx = localList.findIndex((o) => o.id === id);
  if (idx !== -1) {
    localList[idx] = { ...localList[idx], ...patch };
    localStorage.setItem("nexus_local_orders", JSON.stringify(localList));
    const { writeAuditEvent } = await import("@/lib/audit");
    await writeAuditEvent({
      action: "ORDER_TRACKING_UPDATE",
      entityType: "order",
      entityId: id,
      summary: `Tracking updated on #${id.slice(0, 8).toUpperCase()}`,
      metadata: { order_id: id, ...patch },
    });
    return;
  }

  const { error } = await supabase.from("orders").update(patch).eq("id", id);
  if (error) throw error;

  const { writeAuditEvent } = await import("@/lib/audit");
  await writeAuditEvent({
    action: "ORDER_TRACKING_UPDATE",
    entityType: "order",
    entityId: id,
    summary: `Tracking updated on #${id.slice(0, 8).toUpperCase()}`,
    metadata: { order_id: id, ...patch },
  });
}

export async function updateOrderItemFulfillment(
  itemId: string,
  fulfillment_status: ItemFulfillmentStatus,
  dispatched_at?: string | null,
) {
  const localList = getLocalOrders();
  let found = false;
  for (const o of localList) {
    const itemIdx = asOrderItems(o.items).findIndex((i) => i.id === itemId);
    if (itemIdx !== -1) {
      o.items[itemIdx].fulfillment_status = fulfillment_status;
      if (fulfillment_status === "dispatched" || fulfillment_status === "in_transit") {
        o.items[itemIdx].dispatched_at = dispatched_at ?? new Date().toISOString();
      }
      found = true;
      break;
    }
  }
  if (found) {
    localStorage.setItem("nexus_local_orders", JSON.stringify(localList));
    return;
  }

  const patch: Record<string, unknown> = { fulfillment_status };
  if (fulfillment_status === "dispatched" || fulfillment_status === "in_transit") {
    patch.dispatched_at = dispatched_at ?? new Date().toISOString();
  }
  const { error } = await supabase.from("order_items").update(patch).eq("id", itemId);
  if (error) throw error;
}

/**
 * Permanently remove an order from the admin order log.
 * Restores inventory when the order had reserved stock and was not already cancelled.
 */
export async function deleteOrder(id: string): Promise<void> {
  const cleanId = id.trim();
  if (!cleanId) throw new Error("Order id is required");

  // Local / demo orders
  const localList = getLocalOrders();
  const localIdx = localList.findIndex((o) => o.id === cleanId);
  if (localIdx !== -1) {
    const order = localList[localIdx];
    if (order.status !== "cancelled" && order.stock_adjusted !== false) {
      const lines = stockEnforcedLines(
        (order.items ?? []).map((i) => ({
          product_slug: i.product_slug,
          quantity: i.quantity,
        })),
      );
      if (lines.length) await restoreInventory(lines);
    }
    localList.splice(localIdx, 1);
    localStorage.setItem("nexus_local_orders", JSON.stringify(localList));
    window.dispatchEvent(new Event("nexus-orders-update"));

    const { writeAuditEvent } = await import("@/lib/audit");
    await writeAuditEvent({
      action: "ORDER_DELETE",
      oldValue: order.status,
      newValue: "deleted",
      entityType: "order",
      entityId: cleanId,
      summary: `Deleted order #${cleanId.slice(0, 8).toUpperCase()} · ${order.customer_name}`,
      metadata: {
        order_id: cleanId,
        total_pkr: order.total_pkr,
        customer: order.customer_name,
        payment_method: order.payment_method,
        subtotal_pkr: order.subtotal_pkr,
        tax_pkr: order.tax_pkr,
        payment_fee_pkr: order.payment_fee_pkr,
      },
    });
    return;
  }

  if (isDemoOrderId(cleanId)) {
    throw new Error("Demo orders cannot be deleted from the live store");
  }

  const { data: orderRow, error: fetchErr } = await supabase
    .from("orders")
    .select("id, status, stock_adjusted, total_pkr, customer_name")
    .eq("id", cleanId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!orderRow) throw new Error("Order not found");

  if (orderRow.status !== "cancelled") {
    await releaseOrderStock(cleanId);
  }

  // Cascade deletes order_items via FK
  const { data: deleted, error } = await supabase
    .from("orders")
    .delete()
    .eq("id", cleanId)
    .select("id");
  if (error) throw error;
  if (!deleted?.length) {
    throw new Error("Delete blocked — refresh and try again, or check admin permissions.");
  }

  const { writeAuditEvent } = await import("@/lib/audit");
  await writeAuditEvent({
    action: "ORDER_DELETE",
    oldValue: orderRow.status,
    newValue: "deleted",
    entityType: "order",
    entityId: cleanId,
    summary: `Deleted order #${cleanId.slice(0, 8).toUpperCase()} · ${orderRow.customer_name}`,
    metadata: {
      order_id: cleanId,
      total_pkr: orderRow.total_pkr,
      customer: orderRow.customer_name,
    },
  });

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("nexus-orders-update"));
  }
}
