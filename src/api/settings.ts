import { createServerFn } from "@tanstack/react-start";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { MOCK_DELIVERY_METHODS, MOCK_PAYMENT_METHODS, MOCK_SITE_SETTINGS } from "@/lib/mock-data";
import { DEFAULT_CHECKOUT_CONFIG, parseJsonSetting } from "@/lib/checkout-totals";
import { hydrateSupabaseServerEnv } from "@/lib/hydrate-server-env";
import { sanitizeSiteSettings } from "@/lib/sanitize-settings";
import { materializeDataUrisInValue } from "@/lib/upload-image";
import { ensureWriteSession, isSessionExpiryError } from "@/lib/auth-session";
import type { CheckoutConfig, DeliveryMethod, PaymentMethod } from "@/types/commerce";

function numSetting(value: unknown, fallback: number): number {
  if (value == null) return fallback;
  const n = Number(String(value).replace(/"/g, ""));
  return Number.isFinite(n) ? n : fallback;
}

function withTimeout<T>(promise: PromiseLike<T>, ms = 12000): Promise<T> {
  let timeoutId: any;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`Timeout of ${ms}ms exceeded`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timeoutId);
  });
}

export const SITE_SETTINGS_QUERY_KEY = ["site-settings"] as const;
export const SITE_SETTINGS_STALE_MS = 60_000;

function siteSettingsMap(rows: { key: string; value: unknown }[]): Record<string, unknown> {
  const map: Record<string, unknown> = {};
  for (const row of rows) map[row.key] = row.value;
  return map;
}

async function loadSiteSettingsRows(): Promise<{ key: string; value: unknown }[]> {
  hydrateSupabaseServerEnv();
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("site_settings").select("key,value");
    if (!error && data?.length) return data;
    if (error) console.warn("[site_settings] service role:", error.message);
  } catch {
    // Local dev without SUPABASE_SERVICE_ROLE_KEY — fall through to anon client.
  }
  const { data, error } = await supabase.from("site_settings").select("key,value");
  if (error) throw error;
  return data ?? [];
}

/** Worker/SSR: reliable Supabase read (service role when configured). */
export const fetchSiteSettingsFn = createServerFn({ method: "GET" }).handler(async () => {
  const rows = await loadSiteSettingsRows();
  if (!rows.length) throw new Error("site_settings returned no rows");
  return sanitizeSiteSettings(siteSettingsMap(rows));
});

export async function fetchSiteSettings() {
  const timeoutMs = isSupabaseConfigured() ? 15_000 : 4000;

  if (isSupabaseConfigured()) {
    try {
      return await withTimeout(fetchSiteSettingsFn(), timeoutMs);
    } catch (serverErr) {
      console.warn("fetchSiteSettings (server):", serverErr);
      try {
        const { data, error } = await withTimeout(
          supabase.from("site_settings").select("key,value"),
          timeoutMs,
        );
        if (error) throw error;
        if (data?.length) return sanitizeSiteSettings(siteSettingsMap(data));
      } catch (clientErr) {
        console.warn("fetchSiteSettings (client):", clientErr);
      }
    }
  } else {
    try {
      const { data, error } = await withTimeout(
        supabase.from("site_settings").select("key,value"),
        timeoutMs,
      );
      if (error) throw error;
      if (data?.length) return sanitizeSiteSettings(siteSettingsMap(data));
    } catch {
      /* demo */
    }
  }

  return sanitizeSiteSettings({ ...MOCK_SITE_SETTINGS });
}

export async function fetchPaymentMethods(): Promise<PaymentMethod[]> {
  const cfg = await fetchCheckoutConfig();
  return cfg.payment_methods;
}

export async function fetchDeliveryMethods(): Promise<DeliveryMethod[]> {
  const cfg = await fetchCheckoutConfig();
  return cfg.delivery_methods;
}

export async function fetchCheckoutConfig(): Promise<CheckoutConfig> {
  try {
    const settings = await fetchSiteSettings();
    const payments = parseJsonSetting<PaymentMethod[]>(
      settings.payment_methods,
      MOCK_PAYMENT_METHODS,
    );
    const delivery = parseJsonSetting<DeliveryMethod[]>(
      settings.delivery_methods,
      MOCK_DELIVERY_METHODS,
    );
    if (payments.length || delivery.length) {
      return {
        tax_rate_pct: numSetting(settings.tax_rate_pct, DEFAULT_CHECKOUT_CONFIG.tax_rate_pct),
        tax_label: String(settings.tax_label ?? DEFAULT_CHECKOUT_CONFIG.tax_label).replace(
          /"/g,
          "",
        ),
        free_shipping_min_pkr: numSetting(
          settings.free_shipping_min_pkr,
          DEFAULT_CHECKOUT_CONFIG.free_shipping_min_pkr,
        ),
        cod_handling_fee_pkr: numSetting(settings.cod_handling_fee_pkr, 0),
        payment_methods: payments.length ? payments : MOCK_PAYMENT_METHODS,
        delivery_methods: delivery.length ? delivery : MOCK_DELIVERY_METHODS,
      };
    }
  } catch {
    /* demo */
  }
  return {
    ...DEFAULT_CHECKOUT_CONFIG,
    payment_methods: MOCK_PAYMENT_METHODS,
    delivery_methods: MOCK_DELIVERY_METHODS,
  };
}

export async function updateSiteSetting(key: string, value: unknown) {
  // Convert any leftover base64/data-URI images to CDN URLs before persist.
  let nextValue = value;
  try {
    nextValue = await materializeDataUrisInValue(value);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Image upload failed";
    if (/sign in|session expired/i.test(message)) {
      throw new Error(message);
    }
    if (/exp["']?\s*claim|timestamp check failed|jwt expired/i.test(message)) {
      throw new Error("Session expired. Sign in again, then re-upload the image and save.");
    }
    throw new Error(`${message}. Re-upload the image via the picker, then save again.`);
  }

  const serialized = typeof nextValue === "string" ? nextValue : JSON.stringify(nextValue ?? null);
  if (/data:image\/[a-z0-9+.-]+;base64,/i.test(serialized)) {
    throw new Error(
      "Image must be a CDN URL (upload via the image picker). Base64 images are not saved.",
    );
  }
  if (serialized.length > 400_000) {
    throw new Error("Setting payload is too large. Use shorter text or CDN image URLs.");
  }

  await ensureWriteSession();
  const { error } = await supabase
    .from("site_settings")
    .upsert({ key, value: nextValue as never, updated_at: new Date().toISOString() });
  if (error) {
    if (isSessionExpiryError(error)) {
      throw new Error("Your login expired. Sign in again, then save.");
    }
    if (error.code === "42501") {
      throw new Error("Not saved: this account is not allowed to change site settings (admin login required).");
    }
    throw error;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("nexus-settings-update"));
  }
}
