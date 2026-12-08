import { createServerFn } from "@tanstack/react-start";
import {
  loadProductViewStats,
  loadTrafficStats,
  recordStorefrontVisit,
  type ProductViewRow,
  type TrafficStats,
} from "@/lib/traffic-store";

async function trafficKv(): Promise<KVNamespace> {
  const { env } = await import("cloudflare:workers");
  const kv = (env as { INBOX?: KVNamespace }).INBOX;
  if (!kv) throw new Error("Traffic storage is not bound on this Worker");
  return kv;
}

export const recordVisit = createServerFn({ method: "POST" })
  .validator(
    (d: { sessionId: string; path: string; visitorId?: string; fromGoogle?: boolean }) => ({
      sessionId: String(d?.sessionId ?? ""),
      path: String(d?.path ?? ""),
      visitorId: typeof d?.visitorId === "string" ? d.visitorId : undefined,
      fromGoogle: d?.fromGoogle === true,
    }),
  )
  .handler(async ({ data }) => {
    const kv = await trafficKv();
    await recordStorefrontVisit(kv, data);
    return { ok: true as const };
  });

export const fetchTrafficStats = createServerFn({ method: "GET" }).handler(
  async (): Promise<TrafficStats> => {
    const { requireStaff } = await import("@/lib/server-auth");
    await requireStaff();
    const kv = await trafficKv();
    return loadTrafficStats(kv);
  },
);

/** Staff only: views and different people per product page. */
export const fetchProductViewStats = createServerFn({ method: "GET" }).handler(
  async (): Promise<ProductViewRow[]> => {
    const { requireStaff } = await import("@/lib/server-auth");
    await requireStaff();
    const kv = await trafficKv();
    return loadProductViewStats(kv);
  },
);
