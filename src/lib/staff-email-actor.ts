import { getRequest } from "@tanstack/react-start/server";

export type StaffEmailActor = {
  userId: string;
  email: string;
  name: string;
};

/**
 * Resolve the signed-in staff member from the Bearer token attached by
 * attachSupabaseAuth, then enforce customer-email send permission.
 * Super Admin always allowed; Admin only when profiles.can_send_customer_email.
 */
export async function requireCustomerEmailActor(): Promise<StaffEmailActor> {
  const request = getRequest();
  const authHeader = request?.headers?.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    throw new Error("Sign in required to send customer email");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) throw new Error("Sign in required to send customer email");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const {
    data: { user },
    error,
  } = await supabaseAdmin.auth.getUser(token);
  if (error || !user) throw new Error("Session expired. Sign in again to send email.");

  const { data: roleRows, error: roleError } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  if (roleError) throw new Error("Could not verify staff role");

  const roles = (roleRows ?? []).map((row) => String(row.role));
  const isSuper = roles.includes("super_admin");
  const isAdmin = isSuper || roles.includes("admin");
  if (!isAdmin) throw new Error("Only Admin or Super Admin can send customer email");

  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("can_send_customer_email, full_name")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) throw new Error("Could not verify email access");

  if (!isSuper && !profile?.can_send_customer_email) {
    throw new Error(
      "You do not have permission to send customer email. Ask a Super Admin to enable Email access for your account.",
    );
  }

  const email = (user.email || "").trim().toLowerCase();
  const name =
    (profile?.full_name || "").trim() ||
    (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name.trim() : "") ||
    email ||
    "Staff";

  return { userId: user.id, email, name };
}
