import { findPcbRefInText } from "@/lib/pcb-file-ref";

export type InboxSource =
  "inbound_email" | "contact_form" | "iot_lead" | "site_survey" | "pcb_quote";
export type InboxStatus = "unread" | "read" | "archived";

export type InboxReply = {
  id: string;
  body: string;
  /** Outbound From address shown to the customer (always info@smartzone.pk). */
  from_email: string;
  sent_at: string;
  /** Staff who sent this reply (internal attribution — not visible to customer). */
  sent_by_user_id?: string;
  sent_by_name?: string;
  sent_by_email?: string;
};

/**
 * Staff-facing label: who replied, via which outbound address.
 * Personal staff email is only for Super Admin; other staff see name → info@.
 * Customer emails always use info@ only (never this label).
 */
export function inboxReplyAttribution(
  reply: Pick<InboxReply, "from_email" | "sent_by_name" | "sent_by_email">,
  opts?: { showStaffEmail?: boolean },
): string {
  const via = reply.from_email || "info@smartzone.pk";
  const who = (reply.sent_by_name || "").trim();
  const staffEmail = opts?.showStaffEmail ? (reply.sent_by_email || "").trim() : "";
  if (who && staffEmail) return `${who} (${staffEmail}) → ${via}`;
  if (who) return `${who} → ${via}`;
  if (staffEmail) return `${staffEmail} → ${via}`;
  return via;
}

/** Field-job pipeline for Site Survey (stored on message.meta). */
export type SurveyStage =
  "new" | "contacted" | "scheduled" | "on_site" | "quote_sent" | "won" | "lost";

export const SURVEY_STAGES: { value: SurveyStage; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "scheduled", label: "Survey scheduled" },
  { value: "on_site", label: "On site" },
  { value: "quote_sent", label: "Quote sent" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
];

export type InboxLeadMeta = {
  phone?: string;
  company?: string;
  solution?: string;
  address?: string;
  city?: string;
  area?: string;
  lat?: number;
  lng?: number;
  /** villa | society | factory | office | other */
  property_type?: string;
  /** Customer preferred visit window (free text or ISO local). */
  preferred_window?: string;
  survey_stage?: SurveyStage;
  assignee_email?: string;
  assignee_name?: string;
  /** ISO datetime for scheduled visit */
  visit_at?: string;
  internal_notes?: string;
};

export {
  MAX_INBOX_ATTACHMENTS,
  MAX_INBOX_ATTACHMENT_BYTES,
  canPreviewInboxAttachment,
  formatAttachmentSize,
  inboxAttachmentKey,
  inboxAttachmentPrefix,
  type InboxAttachment,
} from "@/lib/inbox-attachments";
import type { InboxAttachment } from "@/lib/inbox-attachments";

export type InboxMessage = {
  id: string;
  source: InboxSource;
  status: InboxStatus;
  from_name: string;
  from_email: string;
  to_email: string;
  subject: string;
  body: string;
  created_at: string;
  replies?: InboxReply[];
  meta?: InboxLeadMeta;
  /** Files attached to an inbound email. */
  attachments?: InboxAttachment[];
};

export function inboxSourceLabel(source: InboxSource): string {
  if (source === "inbound_email") return "Email";
  if (source === "iot_lead") return "IoT lead";
  if (source === "site_survey") return "Site survey";
  if (source === "pcb_quote") return "PCB quote";
  return "Contact form";
}

export type InboxThread = {
  key: string;
  email: string;
  name: string;
  subject: string;
  latestAt: string;
  messages: InboxMessage[];
  unread: number;
  replyCount: number;
};

/** One conversation per sender email. Messages without an address stay separate. */
export function inboxThreadKey(row: InboxMessage): string {
  const email = row.from_email.trim().toLowerCase();
  if (!email.includes("@") || email.endsWith("@unknown")) return `msg:${row.id}`;
  return email;
}

export function groupInboxThreads(rows: InboxMessage[]): InboxThread[] {
  const buckets = new Map<string, InboxMessage[]>();
  for (const row of rows) {
    const key = inboxThreadKey(row);
    const list = buckets.get(key);
    if (list) list.push(row);
    else buckets.set(key, [row]);
  }

  const threads: InboxThread[] = [];
  for (const [key, list] of buckets) {
    const messages = [...list].sort((a, b) => a.created_at.localeCompare(b.created_at));
    const latest = messages[messages.length - 1];
    const name =
      [...messages]
        .reverse()
        .find((row) => row.from_name.trim())
        ?.from_name.trim() || latest.from_email;
    threads.push({
      key,
      email: latest.from_email,
      name,
      subject: latest.subject,
      latestAt: latest.created_at,
      messages,
      unread: messages.filter((row) => row.status === "unread").length,
      replyCount: messages.reduce((sum, row) => sum + (row.replies?.length ?? 0), 0),
    });
  }

  threads.sort((a, b) => b.latestAt.localeCompare(a.latestAt));
  return threads;
}

/** PCB design / fab quote requests from /pcb (and legacy IoT-lead subjects). */
export function isPcbQuoteMessage(row: InboxMessage): boolean {
  if (row.source === "pcb_quote") return true;
  return /^PCB quote\b/i.test(row.subject.trim());
}

export function isSiteSurveyMessage(row: InboxMessage): boolean {
  if (isPcbQuoteMessage(row)) return false;
  return row.source === "site_survey" || row.source === "iot_lead";
}

/** Extract Gerber/ZIP attachment URL pasted into a PCB quote body. */
/**
 * PCB attachment in a stored message. Only our own private storage references are recognised
 * (`pcb-file://…` or legacy Supabase links to pcb-quotes/) — customer-typed links never become
 * a "Download" button. Downloads go through getPcbFileDownloadUrl (staff-only signed URL).
 */
export function pcbAttachmentFromBody(body: string): {
  /** Storage reference to pass to getPcbFileDownloadUrl. */
  ref: string;
  /** Short label for display (bucket/path, never a usable public link). */
  display: string;
  fileName?: string;
  size?: string;
} | null {
  if (!body) return null;
  const found = findPcbRefInText(body);
  if (!found) return null;

  const nameMatch = body.match(
    /(?:Attachment|Gerber File|BOM File|CPL File):\s*(.+?)\s*(?:\(|\n|$)/i,
  );
  let fileName = nameMatch?.[1]?.trim();
  if (!fileName || /^(pcb-file:\/\/|https?:\/\/)/i.test(fileName)) {
    const lastSeg = found.ref.path.split("/").pop() ?? "";
    fileName = lastSeg.replace(/^[0-9a-f-]{36}-/i, "").replace(/^\d+-/, "") || "attachment.zip";
  }
  const sizeMatch = body.match(/Attachment:\s*.+?\((.+?)\)/i);

  return {
    ref: found.raw,
    display: `${found.ref.bucket}/${found.ref.path}`,
    fileName,
    size: sizeMatch?.[1]?.trim(),
  };
}

export function surveyStageOf(row: InboxMessage): SurveyStage {
  const stage = row.meta?.survey_stage;
  if (stage && SURVEY_STAGES.some((item) => item.value === stage)) return stage;
  if (row.status === "archived") return "lost";
  return "new";
}

export function surveyStageLabel(stage: SurveyStage): string {
  return SURVEY_STAGES.find((item) => item.value === stage)?.label || stage;
}

export function surveyMapsUrl(meta?: InboxLeadMeta | null): string | null {
  if (!meta) return null;
  if (typeof meta.lat === "number" && typeof meta.lng === "number") {
    return `https://www.google.com/maps?q=${meta.lat},${meta.lng}`;
  }
  const q = [meta.address, meta.area, meta.city].filter(Boolean).join(", ");
  if (!q.trim()) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
