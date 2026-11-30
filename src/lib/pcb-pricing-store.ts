import { createServerFn } from "@tanstack/react-start";
import { mergePcbPricingRates, type PcbPricingRates } from "@/lib/pcb-pricing";

const PCB_PRICING_KEY = "pcb_pricing_rates";

function parseRates(raw: unknown): PcbPricingRates {
  if (!raw || typeof raw !== "object") return mergePcbPricingRates(null);
  return mergePcbPricingRates(raw as Partial<PcbPricingRates>);
}

export const getPcbPricingRates = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchSiteSettings } = await import("@/api/settings");
  const map = await fetchSiteSettings();
  const raw = map[PCB_PRICING_KEY];
  return { rates: parseRates(raw), source: raw != null && raw !== "" ? "admin" : "default" };
});

export const savePcbPricingRates = createServerFn({ method: "POST" })
  .inputValidator((data: PcbPricingRates) => data)
  .handler(async ({ data }) => {
    const { requireCustomerEmailActor } = await import("@/lib/staff-email-actor");
    await requireCustomerEmailActor();
    const { updateSiteSetting } = await import("@/api/settings");
    await updateSiteSetting(PCB_PRICING_KEY, data);
    return { ok: true as const };
  });