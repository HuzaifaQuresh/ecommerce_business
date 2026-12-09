import { extractEmailAttachments, readableEmailBody } from "../src/lib/email-text";
import {
  MAX_INBOX_ATTACHMENTS,
  MAX_INBOX_ATTACHMENT_BYTES,
  inboxAttachmentKey,
  type InboxAttachment,
} from "../src/lib/inbox-attachments";

type InboxMessage = {
  id: string;
  source: "inbound_email" | "contact_form" | "iot_lead" | "site_survey" | "pcb_quote";
  status: "unread" | "read" | "archived";
  from_name: string;
  from_email: string;
  to_email: string;
  subject: string;
  body: string;
  created_at: string;
  attachments?: InboxAttachment[];
};

type IndexEntry = { id: string; created_at: string };

type Env = {
  INBOX: KVNamespace;
  FORWARD_TO?: string;
  INBOX_NOTIFY_TOKEN?: string;
};

const INDEX_KEY = "inbox:index:v1";

function headerValue(headers: Headers, raw: string, name: string): string {
  const fromHeaders = headers.get(name);
  if (fromHeaders?.trim()) return fromHeaders.trim();
  const match = raw.match(new RegExp(`^${name}:\\s*(.+)$`, "im"));
  return match?.[1]?.replace(/\r/g, "").trim() ?? "";
}

function decodeMimeWord(value: string): string {
  return value.replace(/=\?([^?]+)\?([bqBQ])\?([^?]+)\?=/g, (_all, _charset, enc, text) => {
    try {
      if (String(enc).toLowerCase() === "b") return atob(text);
      return decodeURIComponent(text.replace(/_/g, " ").replace(/=([0-9A-Fa-f]{2})/g, "%$1"));
    } catch {
      return text;
    }
  });
}

function extractEmail(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const angle = trimmed.match(/<([^>]+@[^>]+)>/);
  if (angle?.[1]) return angle[1].trim().toLowerCase();
  const bare = trimmed.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return bare?.[0]?.toLowerCase() ?? "";
}

function extractName(value: string): string {
  const trimmed = decodeMimeWord(value).trim();
  if (!trimmed) return "";
  const named = trimmed.match(/^"?([^"<]+)"?\s*</);
  if (named?.[1]) return named[1].trim();
  return "";
}

async function appendToIndex(kv: KVNamespace, entry: IndexEntry): Promise<void> {
  let index: IndexEntry[] = [];
  const raw = await kv.get(INDEX_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as IndexEntry[];
      if (Array.isArray(parsed)) index = parsed;
    } catch {
      index = [];
    }
  }
  const next = [entry, ...index.filter((row) => row.id !== entry.id)].slice(0, 5000);
  await kv.put(INDEX_KEY, JSON.stringify(next));
}

/**
 * Save every attached file privately in inbox storage (one key per file) so Admin Inbox can
 * offer it for download. Files that are too large or fail to save are still listed, marked
 * not stored, so staff know to open the Gmail copy.
 */
async function storeAttachments(
  kv: KVNamespace,
  messageId: string,
  raw: string,
): Promise<InboxAttachment[]> {
  let parts: ReturnType<typeof extractEmailAttachments> = [];
  try {
    parts = extractEmailAttachments(raw, MAX_INBOX_ATTACHMENTS);
  } catch (error) {
    console.warn("inbox attachment parse failed", error);
    return [];
  }
  const saved: InboxAttachment[] = [];
  for (let n = 0; n < parts.length; n++) {
    const part = parts[n];
    const meta: InboxAttachment = {
      n,
      name: part.name,
      type: part.type,
      size: part.bytes.byteLength,
      stored: false,
    };
    if (part.bytes.byteLength <= MAX_INBOX_ATTACHMENT_BYTES) {
      try {
        await kv.put(inboxAttachmentKey(messageId, n), part.bytes);
        meta.stored = true;
      } catch (error) {
        console.warn("inbox attachment put failed", messageId, n, error);
      }
    }
    saved.push(meta);
  }
  return saved;
}

async function storeMessage(kv: KVNamespace, row: InboxMessage): Promise<void> {
  await kv.put(`msg:${row.id}`, JSON.stringify(row));
  await appendToIndex(kv, { id: row.id, created_at: row.created_at });
}

export default {
  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    if (!env.INBOX) {
      console.error("INBOX KV binding missing on smartzone-inbox");
      // Still accept the mail so Cloudflare does not bounce it.
      try {
        await message.forward(env.FORWARD_TO || "huzaifaqur67@gmail.com");
      } catch {
        /* ignore */
      }
      return;
    }

    const id = crypto.randomUUID();
    const created_at = new Date().toISOString();
    const to_email = (message.to || "info@smartzone.pk").toLowerCase();
    const forwardTo = env.FORWARD_TO || "huzaifaqur67@gmail.com";

    // Read the raw stream ONCE up front. Forward after consume often fails on CF.
    let raw = "";
    try {
      raw = await new Response(message.raw).text();
    } catch (error) {
      console.warn("inbox raw read failed", error);
    }

    const fromHeader = headerValue(message.headers, raw, "from") || message.headers.get("from") || "";
    const replyHeader = headerValue(message.headers, raw, "reply-to") || message.headers.get("reply-to") || "";
    let from_email =
      extractEmail(replyHeader) ||
      extractEmail(fromHeader) ||
      extractEmail(message.from) ||
      (message.from || "").toLowerCase() ||
      "unknown@unknown";
    const from_name = extractName(fromHeader);
    const subject = decodeMimeWord(
      headerValue(message.headers, raw, "subject") || message.headers.get("subject") || "(no subject)",
    );
    const attachments = raw ? await storeAttachments(env.INBOX, id, raw) : [];
    const body =
      (raw ? readableEmailBody(raw) : "") ||
      (attachments.length ? "(File attached — no message text.)" : "(empty message)");

    const row: InboxMessage = {
      id,
      source: "inbound_email",
      status: "unread",
      from_name,
      from_email,
      to_email,
      subject,
      body,
      created_at,
      ...(attachments.length ? { attachments } : {}),
    };

    // Persist first — Admin Inbox must get the mail even if Gmail forward fails.
    try {
      await storeMessage(env.INBOX, row);
      console.log("inbox stored", row.id, row.from_email, row.subject);
    } catch (error) {
      console.error("inbox kv put failed", error);
      // Try forward as last resort so mail is not lost entirely.
      try {
        await message.forward(forwardTo);
      } catch (fwdErr) {
        console.error("inbox forward after kv failure also failed", fwdErr);
      }
      throw error;
    }

    // Best-effort Gmail copy. Never fail the Worker after a successful KV write.
    try {
      await message.forward(forwardTo);
    } catch (error) {
      console.warn("gmail forward skipped (mail already in Admin Inbox KV)", error);
    }

    // Other admins do not get the raw forward. Ask the site worker to email them.
    const notifyToken = env.INBOX_NOTIFY_TOKEN?.trim();
    if (notifyToken) {
      try {
        const notifyRes = await fetch("https://smartzone.pk/api/inbox-notify", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${notifyToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            subject: subject || "New inbox message",
            body:
              `From: ${from_name || from_email} <${from_email}>\n\n${body.slice(0, 4000)}` +
              (attachments.length
                ? `\n\nAttached files (open Admin Inbox to download): ${attachments
                    .map((a) => a.name)
                    .join(", ")}`
                : ""),
            replyTo: from_email.includes("@") ? from_email : undefined,
            skipEmails: [forwardTo],
          }),
        });
        if (!notifyRes.ok) console.warn("admin inbox fan-out", notifyRes.status);
      } catch (error) {
        console.warn("admin inbox fan-out skipped", error);
      }
    }
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Lightweight health for ops — never exposes message bodies.
    if (url.pathname === "/health" || url.pathname === "/") {
      let indexCount = 0;
      let kvOk = false;
      try {
        const raw = await env.INBOX.get(INDEX_KEY);
        kvOk = true;
        if (raw) {
          const parsed = JSON.parse(raw) as IndexEntry[];
          if (Array.isArray(parsed)) indexCount = parsed.length;
        }
      } catch {
        kvOk = false;
      }
      return new Response(
        JSON.stringify(
          {
            ok: true,
            service: "smartzone-inbox",
            kvBound: Boolean(env.INBOX),
            kvOk,
            indexedMessages: indexCount,
            route: "info@smartzone.pk → Worker → Admin Inbox KV",
            note: "Cloudflare drops mail FROM your verified destination Gmail TO info@ (loop protection). Test from another address.",
          },
          null,
          2,
        ),
        { headers: { "content-type": "application/json; charset=utf-8" } },
      );
    }

    return new Response("Not found", { status: 404 });
  },
};
