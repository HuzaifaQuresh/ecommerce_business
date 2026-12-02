import { recordPcbInboxMessage, type PcbFileRef } from "@/lib/pcb-inbox-record";
import { sanitizeAttachmentRef } from "@/lib/pcb-file-ref";

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

/** POST /api/inbox — PCB quote form from PcbInstantCalculator */
export async function handleInboxSubmit(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "content-type",
      },
    });
  }
  if (request.method !== "POST") {
    return json(405, { ok: false, error: "Method not allowed" });
  }

  let payload: {
    name?: string;
    email?: string;
    phone?: string;
    service?: string;
    quantity?: string;
    budget?: string;
    message?: string;
    city?: string;
    attachment_url?: string;
    attachment_name?: string;
    attachments?: PcbFileRef[];
  };

  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return json(400, { ok: false, error: "Invalid JSON body" });
  }

  const name = String(payload.name || "").trim();
  const email = String(payload.email || "").trim();
  const phone = String(payload.phone || "").trim();
  const message = String(payload.message || "").trim();

  if (!name || !email.includes("@") || !phone) {
    return json(400, { ok: false, error: "Name, email, and phone are required" });
  }
  if (!message) {
    return json(400, { ok: false, error: "Message / specs are required" });
  }

  // Only references to files we stored ourselves are accepted — never arbitrary links
  // (they would show up as clickable "attachments" in the staff inbox and emails).
  const rawAttachments: PcbFileRef[] = Array.isArray(payload.attachments)
    ? payload.attachments.slice(0, 10)
    : [];
  if (payload.attachment_url) {
    rawAttachments.push({
      url: payload.attachment_url,
      name: payload.attachment_name || "attachment.zip",
    });
  }
  const attachments: PcbFileRef[] = [];
  for (const a of rawAttachments) {
    const ref = sanitizeAttachmentRef(a?.url);
    if (!ref || attachments.some((x) => x.url === ref)) continue;
    attachments.push({
      url: ref,
      name: String(a?.name || "attachment.zip").slice(0, 120),
      size: Number.isFinite(Number(a?.size)) ? Number(a?.size) : undefined,
    });
  }

  try {
    await recordPcbInboxMessage({
      subject: `PCB quote — ${String(payload.service || "PCB services").slice(0, 120)}`,
      name,
      email,
      phone,
      service: payload.service,
      quantity: payload.quantity,
      budget: payload.budget,
      city: payload.city,
      message,
      attachments,
    });
    return json(200, { ok: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Could not save quote to inbox";
    console.warn("handleInboxSubmit", err);
    return json(500, { ok: false, error: msg });
  }
}
