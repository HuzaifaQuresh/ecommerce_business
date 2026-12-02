import { createInboxMessage, saveInboxMessage } from "@/lib/inbox-store";
import type { InboxLeadMeta } from "@/lib/inbox";

/** `url` holds a private storage reference (`pcb-file://pcb-files/…`), not a public link. */
export type PcbFileRef = { name: string; url: string; size?: number };

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export async function inboxKv(): Promise<KVNamespace> {
  const { env } = await import("cloudflare:workers");
  const kv = (env as { INBOX?: KVNamespace }).INBOX;
  if (!kv) throw new Error("Inbox storage is not bound on this Worker");
  return kv;
}

export function formatPcbAttachmentBlock(files: PcbFileRef[]): string {
  return files
    .filter((f) => f.url)
    .map((f) => {
      const sizeStr = f.size != null ? formatBytes(f.size) : "";
      return `Attachment: ${f.name || "upload.zip"}${sizeStr ? ` (${sizeStr})` : ""}\nFile: ${f.url}`;
    })
    .join("\n\n");
}

export async function recordPcbInboxMessage(opts: {
  subject: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  attachments?: PcbFileRef[];
  service?: string;
  quantity?: string;
  city?: string;
  budget?: string;
}): Promise<{ ok: true }> {
  const name = opts.name.trim().slice(0, 120) || "PCB customer";
  const email = opts.email.trim().slice(0, 160);
  const subject = opts.subject.trim().slice(0, 200) || "PCB quote";
  const message = opts.message.trim().slice(0, 8000);

  const extras = [
    opts.phone?.trim() ? `Phone: ${opts.phone.trim()}` : "",
    opts.service?.trim() ? `Solution: ${opts.service.trim()}` : "",
    opts.quantity?.trim() ? `Quantity: ${opts.quantity.trim()}` : "",
    opts.budget?.trim() ? `Budget: ${opts.budget.trim()}` : "",
    opts.city?.trim() ? `City: ${opts.city.trim()}` : "",
  ].filter(Boolean);

  const attachmentBlock = opts.attachments?.length
    ? formatPcbAttachmentBlock(opts.attachments)
    : "";
  const body = [extras.join("\n"), message, attachmentBlock].filter(Boolean).join("\n\n");

  const meta: InboxLeadMeta = { survey_stage: "new" };
  if (opts.phone?.trim()) meta.phone = opts.phone.trim().slice(0, 40);
  if (opts.service?.trim()) meta.solution = opts.service.trim().slice(0, 160);
  if (opts.city?.trim()) meta.city = opts.city.trim().slice(0, 100);

  const kv = await inboxKv();
  const row = createInboxMessage({
    source: "pcb_quote",
    from_name: name,
    from_email: email.includes("@") ? email : "pcb-customer@smartzone.pk",
    to_email: "info@smartzone.pk",
    subject,
    body,
    meta,
  });

  await saveInboxMessage(kv, row);

  try {
    const { notifyAdminInbox } = await import("@/lib/send-admin-email");
    await notifyAdminInbox({
      subject: `PCB quote: ${subject}`,
      // Files are private: the email points staff to the admin panel (signed download there).
      body: `From: ${name} <${row.from_email}>\n\n${body}${
        opts.attachments?.length
          ? "\n\nAttached files are stored privately — download them from Admin → PCB quotes: https://smartzone.pk/admin/pcb"
          : ""
      }`,
      replyTo: email.includes("@") ? email : undefined,
    });
  } catch (e) {
    console.warn("pcb inbox notify email failed:", e);
  }

  return { ok: true };
}
