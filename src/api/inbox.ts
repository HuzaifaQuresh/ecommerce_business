import { createServerFn } from "@tanstack/react-start";
import {
  appendInboxReply,
  createInboxMessage,
  deleteInboxMessage,
  getInboxMessage,
  listInboxMessages,
  patchInboxMessage,
  saveInboxMessage,
  updateInboxMessage,
} from "@/lib/inbox-store";
import {
  SURVEY_STAGES,
  type InboxLeadMeta,
  type InboxSource,
  type InboxStatus,
  type SurveyStage,
} from "@/lib/inbox";
import { readableEmailBody } from "@/lib/email-text";
import { MAX_INBOX_ATTACHMENTS, inboxAttachmentKey } from "@/lib/inbox-attachments";

async function inboxKv(): Promise<KVNamespace> {
  const { env } = await import("cloudflare:workers");
  const kv = (env as { INBOX?: KVNamespace }).INBOX;
  if (!kv) throw new Error("Inbox storage is not bound on this Worker");
  return kv;
}

function cleanMeta(input: InboxLeadMeta | undefined): InboxLeadMeta | undefined {
  if (!input) return undefined;
  const meta: InboxLeadMeta = {};
  if (input.phone?.trim()) meta.phone = input.phone.trim().slice(0, 40);
  if (input.company?.trim()) meta.company = input.company.trim().slice(0, 120);
  if (input.solution?.trim()) meta.solution = input.solution.trim().slice(0, 160);
  if (input.address?.trim()) meta.address = input.address.trim().slice(0, 400);
  if (input.city?.trim()) meta.city = input.city.trim().slice(0, 100);
  if (input.area?.trim()) meta.area = input.area.trim().slice(0, 120);
  if (input.property_type?.trim()) meta.property_type = input.property_type.trim().slice(0, 40);
  if (input.preferred_window?.trim()) {
    meta.preferred_window = input.preferred_window.trim().slice(0, 120);
  }
  if (typeof input.lat === "number" && Number.isFinite(input.lat)) {
    meta.lat = Math.round(input.lat * 1e6) / 1e6;
  }
  if (typeof input.lng === "number" && Number.isFinite(input.lng)) {
    meta.lng = Math.round(input.lng * 1e6) / 1e6;
  }
  if (input.survey_stage && SURVEY_STAGES.some((s) => s.value === input.survey_stage)) {
    meta.survey_stage = input.survey_stage;
  }
  if (input.assignee_email?.trim().includes("@")) {
    meta.assignee_email = input.assignee_email.trim().toLowerCase().slice(0, 160);
  }
  if (input.assignee_name?.trim()) meta.assignee_name = input.assignee_name.trim().slice(0, 120);
  if (input.visit_at?.trim()) meta.visit_at = input.visit_at.trim().slice(0, 40);
  if (typeof input.internal_notes === "string") {
    meta.internal_notes = input.internal_notes.trim().slice(0, 4000);
  }
  return Object.keys(meta).length ? meta : undefined;
}

export const submitInboxLead = createServerFn({ method: "POST" })
  .validator(
    (d: {
      source: "contact_form" | "iot_lead" | "site_survey" | "pcb_quote";
      name: string;
      email: string;
      subject: string;
      message: string;
      company?: string;
      phone?: string;
      solution?: string;
      address?: string;
      city?: string;
      area?: string;
      property_type?: string;
      preferred_window?: string;
      lat?: number;
      lng?: number;
    }) => d,
  )
  .handler(async ({ data }) => {
    const name = data.name.trim().slice(0, 120);
    const email = data.email.trim().slice(0, 160);
    const subject = data.subject.trim().slice(0, 200);
    const message = data.message.trim().slice(0, 8000);
    if (!name || !email.includes("@") || !message) {
      throw new Error("Name, email, and message are required");
    }
    if (data.source === "site_survey" && !data.address?.trim()) {
      throw new Error("Site address is required for a site survey");
    }

    const meta = cleanMeta({
      phone: data.phone,
      company: data.company,
      solution: data.solution,
      address: data.address,
      city: data.city,
      area: data.area,
      property_type: data.property_type,
      preferred_window: data.preferred_window,
      lat: data.lat,
      lng: data.lng,
      survey_stage:
        data.source === "site_survey" || data.source === "iot_lead" || data.source === "pcb_quote"
          ? "new"
          : undefined,
    });

    const extras = [
      data.company ? `Company: ${data.company}` : "",
      data.phone ? `Phone: ${data.phone}` : "",
      data.solution ? `Solution: ${data.solution}` : "",
      data.property_type ? `Property: ${data.property_type}` : "",
      data.address ? `Address: ${data.address}` : "",
      data.area ? `Area: ${data.area}` : "",
      data.city ? `City: ${data.city}` : "",
      data.preferred_window ? `Preferred visit: ${data.preferred_window}` : "",
      typeof data.lat === "number" && typeof data.lng === "number"
        ? `Map pin: ${data.lat}, ${data.lng}`
        : "",
    ].filter(Boolean);

    const body = extras.length ? `${extras.join("\n")}\n\n${message}` : message;
    const kv = await inboxKv();
    await saveInboxMessage(
      kv,
      createInboxMessage({
        source: data.source as InboxSource,
        from_name: name,
        from_email: email,
        to_email: "info@smartzone.pk",
        subject,
        body,
        meta,
      }),
    );
    const { notifyAdminInbox } = await import("@/lib/send-admin-email");
    const notifySubject =
      data.source === "site_survey"
        ? `Site survey: ${subject}`
        : data.source === "pcb_quote"
          ? `PCB quote: ${subject}`
          : subject;
    const notified = await notifyAdminInbox({
      subject: notifySubject,
      body: `From: ${name} <${email}>\n\n${body}`,
      replyTo: email,
    });
    return {
      ok: true as const,
      notified: notified.delivered,
      notifyDetail: notified.detail,
    };
  });

export const fetchOutboundMailHealth = createServerFn({ method: "GET" }).handler(async () => {
  const { requireStaff } = await import("@/lib/server-auth");
  await requireStaff();
  const { getOutboundMailHealth } = await import("@/lib/send-admin-email");
  return getOutboundMailHealth();
});

export const fetchInboxMessages = createServerFn({ method: "GET" })
  .validator((d: { fresh?: number } | undefined) => d ?? {})
  .handler(async () => {
    const { requireStaff } = await import("@/lib/server-auth");
    await requireStaff();
    const kv = await inboxKv();
    const { readableHeader } = await import("@/lib/email-text");
    // Older emails were stored with broken characters in subject / sender name — fix on read.
    return (await listInboxMessages(kv)).map((row) => ({
      ...row,
      subject: readableHeader(row.subject),
      from_name: readableHeader(row.from_name),
    }));
  });

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

/** Staff only: one file attached to an inbound email (base64, at most 20 MB). */
export const fetchInboxAttachment = createServerFn({ method: "POST" })
  .validator((d: { id: string; n: number }) => {
    const id = String(d?.id ?? "").trim();
    const n = Number(d?.n);
    if (!id || id.length > 80 || !Number.isInteger(n) || n < 0 || n >= MAX_INBOX_ATTACHMENTS) {
      throw new Error("Invalid attachment");
    }
    return { id, n };
  })
  .handler(async ({ data }) => {
    const { requireStaff } = await import("@/lib/server-auth");
    await requireStaff();
    const kv = await inboxKv();
    const message = await getInboxMessage(kv, data.id);
    const meta = message?.attachments?.find((a) => a.n === data.n);
    if (!message || !meta) throw new Error("This file is no longer available.");
    if (!meta.stored) {
      throw new Error("This file was too large to keep here — open the Gmail copy of the email.");
    }
    const buf = await kv.get(inboxAttachmentKey(message.id, data.n), "arrayBuffer");
    if (!buf) throw new Error("This file is no longer available.");
    return {
      name: meta.name,
      type: meta.type || "application/octet-stream",
      base64: bytesToBase64(new Uint8Array(buf)),
    };
  });

export const updateInboxStatus = createServerFn({ method: "POST" })
  .validator((d: { id: string; status: InboxStatus }) => d)
  .handler(async ({ data }) => {
    const { requireStaff } = await import("@/lib/server-auth");
    await requireStaff();
    const kv = await inboxKv();
    const updated = await updateInboxMessage(kv, data.id, data.status);
    // Already deleted / eventual consistency — treat as no-op so UI does not toast "Message not found"
    if (!updated) return { ok: true as const, missing: true as const };
    return { ok: true as const, missing: false as const };
  });

export const deleteInboxMessageFn = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { requireStaff } = await import("@/lib/server-auth");
    await requireStaff();
    const kv = await inboxKv();
    await deleteInboxMessage(kv, data.id);
    return { ok: true as const };
  });

export const replyInboxMessageFn = createServerFn({ method: "POST" })
  .validator((d: { id: string; body: string }) => d)
  .handler(async ({ data }) => {
    const { requireCustomerEmailActor } = await import("@/lib/staff-email-actor");
    const actor = await requireCustomerEmailActor();

    const body = data.body.trim().slice(0, 8000);
    if (!body) throw new Error("Reply cannot be empty");

    const kv = await inboxKv();
    const message = await getInboxMessage(kv, data.id);
    if (!message) throw new Error("Message not found");
    if (!message.from_email.includes("@")) throw new Error("This message has no reply address");

    // Keep outbound lean: signature only. Full thread history already lives in Admin Inbox.
    // Quoting prior turns here makes the next customer reply balloon with nested "> On … wrote:".
    const outbound = `${body}\n\n--\nSmartZone\nhttps://smartzone.pk\ninfo@smartzone.pk`;

    const { sendCustomerReply } = await import("@/lib/send-admin-email");
    const outboundResult = await sendCustomerReply({
      toEmail: message.from_email,
      toName: message.from_name,
      subject: message.subject,
      body: outbound,
    });

    // Always persist the reply in Admin Inbox so Send never feels broken.
    // Email delivery is best-effort (Resend / CF / Gmail compose).
    const deliveryNote = outboundResult.delivered
      ? outboundResult.adminRelay
        ? "[Sent via admin Gmail relay — confirm in Gmail if needed]\n\n"
        : ""
      : "[Saved here — open Gmail to deliver to the customer]\n\n";

    await appendInboxReply(kv, message.id, {
      id: crypto.randomUUID(),
      body: `${deliveryNote}${body}`,
      from_email: "info@smartzone.pk",
      sent_at: new Date().toISOString(),
      sent_by_user_id: actor.userId,
      sent_by_name: actor.name,
      sent_by_email: actor.email,
    });

    return {
      ok: true as const,
      delivered: outboundResult.delivered,
      adminRelay: outboundResult.adminRelay,
      composeUrl: outboundResult.composeUrl,
      detail: outboundResult.detail,
      saved: true as const,
      sentBy: { name: actor.name, email: actor.email },
    };
  });

/** Update site-survey dispatch fields (stage, assignee, visit, notes). */
export const updateSiteSurveyFn = createServerFn({ method: "POST" })
  .validator(
    (d: {
      id: string;
      survey_stage?: SurveyStage;
      assignee_email?: string;
      visit_at?: string;
      internal_notes?: string;
      markRead?: boolean;
    }) => d,
  )
  .handler(async ({ data }) => {
    const { requireStaff } = await import("@/lib/server-auth");
    await requireStaff();
    const kv = await inboxKv();
    const metaPatch: InboxLeadMeta = {};
    if (data.survey_stage) {
      if (!SURVEY_STAGES.some((s) => s.value === data.survey_stage)) {
        throw new Error("Invalid survey stage");
      }
      metaPatch.survey_stage = data.survey_stage;
    }
    if (typeof data.assignee_email === "string") {
      const email = data.assignee_email.trim().toLowerCase();
      metaPatch.assignee_email = email.includes("@") ? email.slice(0, 160) : "";
    }
    if (typeof data.visit_at === "string") {
      metaPatch.visit_at = data.visit_at.trim().slice(0, 40);
    }
    if (typeof data.internal_notes === "string") {
      metaPatch.internal_notes = data.internal_notes.trim().slice(0, 4000);
    }

    const updated = await patchInboxMessage(kv, data.id, {
      status: data.markRead ? "read" : undefined,
      meta: Object.keys(metaPatch).length ? metaPatch : undefined,
    });
    if (!updated) return { ok: true as const, missing: true as const };
    return { ok: true as const, missing: false as const, message: updated };
  });

/** Forward a site survey to a field engineer / relevant person via email. */
export const forwardSiteSurveyFn = createServerFn({ method: "POST" })
  .validator((d: { id: string; toEmail: string; note?: string }) => d)
  .handler(async ({ data }) => {
    const { requireCustomerEmailActor } = await import("@/lib/staff-email-actor");
    const actor = await requireCustomerEmailActor();

    const toEmail = data.toEmail.trim().slice(0, 160);
    if (!toEmail.includes("@")) throw new Error("Enter a valid assignee email");

    const kv = await inboxKv();
    const message = await getInboxMessage(kv, data.id);
    if (!message) throw new Error("Survey request not found");

    const note = (data.note || "").trim().slice(0, 2000);
    const meta = message.meta;
    const maps =
      meta && typeof meta.lat === "number" && typeof meta.lng === "number"
        ? `https://www.google.com/maps?q=${meta.lat},${meta.lng}`
        : meta?.address
          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              [meta.address, meta.area, meta.city].filter(Boolean).join(", "),
            )}`
          : null;

    const body = [
      "New site survey assignment from SmartZone admin.",
      "",
      `Customer: ${message.from_name}`,
      `Email: ${message.from_email}`,
      meta?.phone ? `Phone: ${meta.phone}` : "",
      meta?.company ? `Company: ${meta.company}` : "",
      meta?.solution ? `Solution: ${meta.solution}` : "",
      meta?.property_type ? `Property: ${meta.property_type}` : "",
      meta?.address ? `Address: ${meta.address}` : "",
      meta?.area ? `Area: ${meta.area}` : "",
      meta?.city ? `City: ${meta.city}` : "",
      meta?.preferred_window ? `Customer preferred visit: ${meta.preferred_window}` : "",
      meta?.visit_at ? `Scheduled visit: ${meta.visit_at}` : "",
      maps ? `Maps: ${maps}` : "",
      "",
      "--- Original request ---",
      readableEmailBody(message.body),
      note ? `\n--- Admin note ---\n${note}` : "",
      "",
      "Reply to the customer from Admin → Site Survey, or contact them directly.",
    ]
      .filter((line) => line !== "")
      .join("\n");

    const { sendCustomerReply } = await import("@/lib/send-admin-email");
    const result = await sendCustomerReply({
      toEmail,
      toName: "SmartZone field team",
      subject: `Site survey assignment: ${message.subject}`,
      body,
    });

    const nextStage: SurveyStage =
      message.meta?.survey_stage === "new" || !message.meta?.survey_stage
        ? "scheduled"
        : (message.meta.survey_stage as SurveyStage);

    await patchInboxMessage(kv, message.id, {
      status: "read",
      meta: {
        assignee_email: toEmail.toLowerCase(),
        survey_stage: nextStage,
        ...(note
          ? { internal_notes: [message.meta?.internal_notes, note].filter(Boolean).join("\n\n") }
          : {}),
      },
    });

    await appendInboxReply(kv, message.id, {
      id: crypto.randomUUID(),
      body: `${result.delivered ? (result.adminRelay ? "[Admin Gmail relay] " : "") : "[Open Gmail to deliver] "}Assigned / forwarded to ${toEmail}${note ? `\n\nNote: ${note}` : ""}`,
      from_email: "info@smartzone.pk",
      sent_at: new Date().toISOString(),
      sent_by_user_id: actor.userId,
      sent_by_name: actor.name,
      sent_by_email: actor.email,
    });

    return {
      ok: true as const,
      delivered: result.delivered,
      adminRelay: result.adminRelay,
      composeUrl: result.composeUrl,
      detail: result.detail,
      saved: true as const,
      sentBy: { name: actor.name, email: actor.email },
    };
  });
