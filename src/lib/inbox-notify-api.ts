import { notifyAdminInbox } from "@/lib/send-admin-email";

function tokensMatch(presented: string, expected: string): boolean {
  if (!expected || presented.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i += 1) {
    mismatch |= presented.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

/** POST /api/inbox-notify — inbox Worker fans out alerts to every admin. */
export async function handleInboxNotify(request: Request): Promise<Response> {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });

  let expected = process.env.INBOX_NOTIFY_TOKEN?.trim() || "";
  try {
    const { env } = await import("cloudflare:workers");
    const fromBinding = (env as { INBOX_NOTIFY_TOKEN?: string }).INBOX_NOTIFY_TOKEN?.trim();
    if (fromBinding) expected = fromBinding;
  } catch {
    /* local Node */
  }

  const header = request.headers.get("authorization") || "";
  const presented = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!tokensMatch(presented, expected)) return new Response("Unauthorized", { status: 401 });

  let payload: { subject?: string; body?: string; replyTo?: string; skipEmails?: string[] };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const subject = String(payload.subject || "New inbox message").slice(0, 200);
  const body = String(payload.body || "").slice(0, 4000);
  if (!body.trim()) return new Response("Bad request", { status: 400 });

  const result = await notifyAdminInbox({
    subject,
    body,
    replyTo: typeof payload.replyTo === "string" ? payload.replyTo : undefined,
    skipEmails: Array.isArray(payload.skipEmails) ? payload.skipEmails.slice(0, 20).map(String) : undefined,
  });
  return Response.json({ ok: result.delivered });
}
