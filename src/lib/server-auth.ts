import { getRequest } from "@tanstack/react-start/server";

/**
 * Server-side caller verification for createServerFn handlers and /api routes.
 *
 * The browser attaches `Authorization: Bearer <supabase access token>` to every server-function
 * call (src/integrations/supabase/auth-attacher.ts). Never trust a user id sent in the payload —
 * always resolve it from the token here.
 */

export class AuthError extends Error {
  readonly status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export type ServerUser = {
  userId: string;
  email: string;
  roles: string[];
  isAdmin: boolean;
  isSuperAdmin: boolean;
};

function bearerToken(request: Request | undefined): string | null {
  const header = request?.headers?.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token || null;
}

/** Resolve the signed-in user from a request (or the current server-function request). */
export async function getServerUser(request?: Request): Promise<ServerUser | null> {
  const token = bearerToken(request ?? getRequest());
  if (!token) return null;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const {
    data: { user },
    error,
  } = await supabaseAdmin.auth.getUser(token);
  if (error || !user) return null;

  const { data: roleRows, error: roleError } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  if (roleError) throw new Error("Could not verify account role");

  const roles = (roleRows ?? []).map((row) => String(row.role));
  const isSuperAdmin = roles.includes("super_admin");
  return {
    userId: user.id,
    email: (user.email || "").trim().toLowerCase(),
    roles,
    isSuperAdmin,
    isAdmin: isSuperAdmin || roles.includes("admin"),
  };
}

/** Any signed-in customer. */
export async function requireUser(request?: Request): Promise<ServerUser> {
  const user = await getServerUser(request);
  if (!user) throw new AuthError("Please sign in again to continue.");
  return user;
}

/** Admin or Super Admin (optionally Super Admin only). Generic message: no role details leak. */
export async function requireStaff(
  opts: { superAdminOnly?: boolean; request?: Request } = {},
): Promise<ServerUser> {
  const user = await getServerUser(opts.request);
  if (!user) throw new AuthError("Please sign in again to continue.");
  const allowed = opts.superAdminOnly ? user.isSuperAdmin : user.isAdmin;
  if (!allowed) throw new AuthError("Not authorised", 403);
  return user;
}
