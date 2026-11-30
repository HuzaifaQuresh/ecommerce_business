import { supabase } from "@/integrations/supabase/client";

const EXPIRY_RE = /jwt expired|exp["']?\s*claim|timestamp check failed|invalid jwt|token.*expired/i;

/**
 * Make sure the admin's login token is still valid before a database write.
 * Admin tabs stay open for hours; once the token expires, writes are sent
 * anonymously and the database silently refuses them.
 */
export async function ensureWriteSession(): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error("You are signed out. Sign in again, then save.");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = session.expires_at ?? 0;
  if (!expiresAt || expiresAt <= nowSec + 120) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session?.access_token) {
      throw new Error("Your login expired. Sign in again, then save.");
    }
  }
}

export function isSessionExpiryError(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message ?? err ?? "");
  return EXPIRY_RE.test(msg);
}
