import { createServerFn } from "@tanstack/react-start";
import type { Voucher } from "@/types/commerce";

function applyVoucher(
  v: Voucher,
  subtotal: number,
): { ok: true; discount: number; voucher: Voucher } | { ok: false; message: string } {
  if (v.expires_at && new Date(v.expires_at) < new Date())
    return { ok: false, message: "Voucher expired" };
  if (v.max_uses != null && v.used_count >= v.max_uses)
    return { ok: false, message: "Voucher fully redeemed" };
  if (subtotal < Number(v.min_order_pkr)) {
    return {
      ok: false,
      message: `Minimum order ${Number(v.min_order_pkr).toLocaleString()} PKR required`,
    };
  }
  let discount = Number(v.discount_flat_pkr);
  if (v.discount_pct > 0)
    discount = Math.max(discount, Math.round(subtotal * (v.discount_pct / 100)));
  return { ok: true, discount, voucher: v };
}

export async function validateVoucher(
  code: string,
  subtotal: number,
): Promise<{ ok: true; discount: number; voucher: Voucher } | { ok: false; message: string }> {
  return validatePublicVoucher({ code, subtotal });
}

export const validatePublicVoucher = createServerFn({ method: "POST" })
  .validator((d: { code: string; subtotal: number }) => ({
    code: String(d?.code ?? "")
      .toUpperCase()
      .trim()
      .slice(0, 80),
    subtotal: Number(d?.subtotal),
  }))
  .handler(async ({ data }) => {
    if (!Number.isFinite(data.subtotal) || data.subtotal < 0) {
      return { ok: false as const, message: "Invalid order amount" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: voucher, error } = await supabaseAdmin
      .from("vouchers")
      .select("*")
      .eq("code", data.code)
      .eq("is_active", true)
      .maybeSingle();
    if (error) {
      throw new Error("Could not check the voucher. Please try again.");
    }
    if (!voucher) {
      return { ok: false as const, message: "Invalid voucher code" };
    }
    return applyVoucher(voucher as Voucher, data.subtotal);
  });

export function calcVoucherDiscount(v: Voucher, subtotal: number) {
  let discount = Number(v.discount_flat_pkr);
  if (v.discount_pct > 0)
    discount = Math.max(discount, Math.round(subtotal * (v.discount_pct / 100)));
  return discount;
}
