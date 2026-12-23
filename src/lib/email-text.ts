const QP_TOKEN = /=[0-9A-Fa-f]{2}/g;
const HIGH_QP_TOKEN = /=(?:[89A-Fa-f][0-9A-Fa-f])/g;

function tidy(value: string): string {
  return value
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function decodeQuotedPrintable(input: string, charset = "utf-8"): string {
  const unfolded = input.replace(/=\r?\n/g, "");
  const bytes: number[] = [];
  for (let i = 0; i < unfolded.length; i++) {
    const hex = unfolded.slice(i + 1, i + 3);
    if (unfolded[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(parseInt(hex, 16));
      i += 2;
      continue;
    }
    const code = unfolded.charCodeAt(i);
    bytes.push(code <= 0xff ? code : 0x3f);
  }
  const encoding = charset.toLowerCase() === "us-ascii" ? "utf-8" : charset;
  try {
    return new TextDecoder(encoding, { fatal: false }).decode(Uint8Array.from(bytes));
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(Uint8Array.from(bytes));
  }
}

function looksQuotedPrintable(text: string): boolean {
  if (/=\r?\n/.test(text)) return true;
  const tokens = text.match(QP_TOKEN);
  const count = tokens?.length ?? 0;
  if (count < 2) return false;
  const high = text.match(HIGH_QP_TOKEN);
  return (high?.length ?? 0) >= 1 || count >= 4;
}

function decodeBase64(body: string, charset: string): string {
  const cleaned = body.replace(/\s/g, "");
  if (!cleaned) return "";
  const bin = atob(cleaned);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const encoding = charset.toLowerCase() === "us-ascii" ? "utf-8" : charset;
  try {
    return new TextDecoder(encoding, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
}

function decodePartBody(body: string, encoding: string, charset: string): string {
  const enc = encoding.toLowerCase();
  if (enc.includes("base64")) {
    try {
      return decodeBase64(body, charset);
    } catch {
      return body;
    }
  }
  if (enc.includes("quoted-printable") || looksQuotedPrintable(body)) {
    return decodeQuotedPrintable(body, charset);
  }
  return body;
}

function htmlToText(html: string): string {
  return tidy(
    html
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<\/div>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&quot;/gi, '"')
      .replace(/&#(\d+);/g, (_, n: string) => {
        const code = Number(n);
        return Number.isFinite(code) ? String.fromCodePoint(code) : "";
      }),
  );
}

function headerMap(block: string): Map<string, string> {
  const headers = new Map<string, string>();
  const unfolded = block.replace(/\r\n/g, "\n").replace(/\n[ \t]+/g, " ");
  for (const line of unfolded.split("\n")) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const name = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (!headers.has(name)) headers.set(name, value);
  }
  return headers;
}

function splitHeadersBody(raw: string): { headers: string; body: string } | null {
  const match = raw.match(/\r?\n\r?\n/);
  if (!match || match.index == null) return null;
  return { headers: raw.slice(0, match.index), body: raw.slice(match.index + match[0].length) };
}

function boundaryOf(contentType: string): string | null {
  const match =
    contentType.match(/boundary="([^"]+)"/i) || contentType.match(/boundary=([^;\s]+)/i);
  return match?.[1]?.trim() || null;
}

function charsetOf(contentType: string): string {
  const match = contentType.match(/charset="?([^";\s]+)"?/i);
  return match?.[1] || "utf-8";
}

function splitMultipart(body: string, boundary: string): string[] {
  const marker = `--${boundary}`;
  return body
    .split(marker)
    .slice(1)
    .map((chunk) => chunk.replace(/^\r?\n/, ""))
    .filter((chunk) => {
      const trimmed = chunk.trim();
      return trimmed.length > 0 && trimmed !== "--";
    })
    .map((chunk) => chunk.replace(/\r?\n--\s*$/g, ""));
}

function looksLikeMimeDump(text: string): boolean {
  return (
    /^(?:received|arc-seal|arc-message-signature|arc-authentication-results|dkim-signature|delivered-to|return-path|mime-version|content-type):/i.test(
      text,
    ) ||
    /\ncontent-type:\s*(?:multipart\/|text\/)/i.test(text) ||
    /\ncontent-transfer-encoding:/i.test(text)
  );
}

function walk(raw: string, depth: number): { plain: string; html: string } {
  if (depth > 8) return { plain: "", html: "" };
  const split = splitHeadersBody(raw);
  if (!split) {
    return looksQuotedPrintable(raw)
      ? { plain: decodeQuotedPrintable(raw), html: "" }
      : { plain: "", html: "" };
  }
  const map = headerMap(split.headers);
  const contentType = map.get("content-type") ?? "";
  const encoding = map.get("content-transfer-encoding") ?? "";
  const boundary = boundaryOf(contentType);
  const charset = charsetOf(contentType);

  if (/multipart\//i.test(contentType) && boundary) {
    let plain = "";
    let html = "";
    for (const part of splitMultipart(split.body, boundary)) {
      const inner = walk(part, depth + 1);
      if (!plain && inner.plain) plain = inner.plain;
      if (!html && inner.html) html = inner.html;
    }
    return { plain, html };
  }

  // An attached file (even a .txt) is not the message text.
  if (/^\s*attachment/i.test(map.get("content-disposition") ?? "")) return { plain: "", html: "" };

  const stripped = split.body.replace(/(?:^|\n)--[^\n]*--\s*$/g, "");
  const decoded = decodePartBody(stripped, encoding, charset).trim();
  if (/text\/html/i.test(contentType)) return { plain: "", html: decoded };
  if (/text\/plain/i.test(contentType)) return { plain: decoded, html: "" };
  if (!contentType && decoded && !looksLikeMimeDump(decoded)) return { plain: decoded, html: "" };
  return { plain: "", html: "" };
}

/**
 * Drop nested reply history (Gmail/Outlook "On … wrote:", Original Message, etc.)
 * so Admin Inbox shows only the new message — the thread UI already has prior turns.
 */
export function stripQuotedReplyHistory(input: string): string {
  const text = input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!text.trim()) return "";

  const lines = text.split("\n");
  let cutAt = -1;

  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t) continue;
    // Gmail / Apple Mail: "On Sun, 11 Oct 2026, 9:45 pm SmartZone, <info@…> wrote:"
    if (/^On .{5,240}\bwrote:\s*$/i.test(t)) {
      cutAt = i;
      break;
    }
    if (/^-{2,}\s*Original Message\s*-{2,}\s*$/i.test(t)) {
      cutAt = i;
      break;
    }
    if (/^-{5,}\s*Forwarded message\s*-{5,}\s*$/i.test(t)) {
      cutAt = i;
      break;
    }
    if (/^Begin forwarded message:\s*$/i.test(t)) {
      cutAt = i;
      break;
    }
    // Outlook separator line
    if (/^_{10,}\s*$/.test(t)) {
      cutAt = i;
      break;
    }
  }

  // No named marker: if a solid run of quoted lines starts mid-message, cut there.
  if (cutAt < 0) {
    for (let i = 1; i < lines.length; i++) {
      const t = lines[i].trim();
      if (!t) continue;
      if (!/^>/.test(t)) continue;
      // Require a few consecutive quote lines so we don't cut on a single ">"
      let run = 0;
      for (let j = i; j < Math.min(i + 4, lines.length); j++) {
        const q = lines[j].trim();
        if (!q || /^>/.test(q)) run += 1;
        else break;
      }
      if (run >= 2) {
        cutAt = i;
        break;
      }
    }
  }

  const kept = cutAt >= 0 ? lines.slice(0, cutAt) : lines;
  // Drop trailing blank / orphan quote lines
  while (kept.length) {
    const last = kept[kept.length - 1].trim();
    if (!last || /^>/.test(last) || last === "--") {
      kept.pop();
      continue;
    }
    break;
  }

  return tidy(kept.join("\n"));
}

/** Turn a stored inbox body or raw RFC822 message into readable text. */
export function readableEmailBody(input: string): string {
  const text = input
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u0000/g, "")
    .trim();
  if (!text) return "";

  let decoded = "";
  if (looksLikeMimeDump(text)) {
    const { plain, html } = walk(text, 0);
    decoded = tidy(plain) || htmlToText(html);
    if (!decoded) return "(This email had no readable text.)";
  } else if (looksQuotedPrintable(text)) {
    decoded = tidy(decodeQuotedPrintable(text));
  } else {
    decoded = tidy(text);
  }

  const fresh = stripQuotedReplyHistory(decoded);
  return (fresh || decoded).slice(0, 20000);
}

/* ------------------------------------------------------------------ */
/* Attachments                                                         */
/* ------------------------------------------------------------------ */

export type EmailAttachmentPart = {
  name: string;
  type: string;
  bytes: Uint8Array;
};

function bytesFromBinaryString(bin: string): Uint8Array {
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xff;
  return out;
}

export function decodeHeaderWords(value: string): string {
  const joined = value.replace(/\?=\s+=\?/g, "?==?");
  return joined.replace(
    /=\?([^?]+)\?([bqBQ])\?([^?]*)\?=/g,
    (_all, charset: string, enc: string, text: string) => {
      try {
        const bytes =
          enc.toLowerCase() === "b"
            ? bytesFromBinaryString(atob(text))
            : bytesFromBinaryString(
                text
                  .replace(/_/g, " ")
                  .replace(/=([0-9A-Fa-f]{2})/g, (_m, h: string) =>
                    String.fromCharCode(parseInt(h, 16)),
                  ),
              );
        return new TextDecoder(charset, { fatal: false }).decode(bytes);
      } catch {
        return text;
      }
    },
  );
}

/** Header parameter value, e.g. filename / name — handles quotes, RFC 2231 (`filename*=`) and =?…?= words. */
function headerParam(header: string, param: string): string {
  if (!header) return "";
  // RFC 2231 continuation: filename*0*=…; filename*1*=…
  const pieces: { idx: number; text: string; encoded: boolean }[] = [];
  const contRe = new RegExp(String.raw`${param}\*(\d+)(\*?)=("([^"]*)"|[^;\s]+)`, "gi");
  for (const m of header.matchAll(contRe)) {
    pieces.push({ idx: Number(m[1]), text: m[4] ?? m[3], encoded: m[2] === "*" });
  }
  let charset = "utf-8";
  const decodePct = (s: string) => {
    try {
      const bytes = bytesFromBinaryString(
        s.replace(/%([0-9A-Fa-f]{2})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16))),
      );
      return new TextDecoder(charset, { fatal: false }).decode(bytes);
    } catch {
      return s;
    }
  };
  if (pieces.length) {
    pieces.sort((a, b) => a.idx - b.idx);
    return pieces
      .map((p, i) => {
        let text = p.text;
        if (p.encoded && i === 0) {
          const m = text.match(/^([^']*)'[^']*'(.*)$/);
          if (m) {
            charset = m[1] || "utf-8";
            text = m[2];
          }
        }
        return p.encoded ? decodePct(text) : text;
      })
      .join("");
  }
  const ext = header.match(new RegExp(String.raw`${param}\*=([^;]+)`, "i"));
  if (ext) {
    const m = ext[1]
      .trim()
      .replace(/^"|"$/g, "")
      .match(/^([^']*)'[^']*'(.*)$/);
    if (m) {
      charset = m[1] || "utf-8";
      return decodePct(m[2]);
    }
  }
  const quoted = header.match(new RegExp(String.raw`(?:^|[;\s])${param}="((?:[^"\\]|\\.)*)"`, "i"));
  if (quoted) return decodeHeaderWords(quoted[1].replace(/\\(.)/g, "$1"));
  const bare = header.match(new RegExp(String.raw`(?:^|[;\s])${param}=([^;\s]+)`, "i"));
  return bare ? decodeHeaderWords(bare[1]) : "";
}

/** Safe display / download name: no folders, no control characters, sensible length. */
export function safeAttachmentName(name: string, fallback = "attachment"): string {
  const visible = Array.from(name)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
    .join("");
  const base = visible.split(/[\\/]/).pop()!.replace(/^\.+/, "").trim();
  const cleaned = base || fallback;
  if (cleaned.length <= 150) return cleaned;
  const dot = cleaned.lastIndexOf(".");
  const ext = dot > 0 && cleaned.length - dot <= 10 ? cleaned.slice(dot) : "";
  return cleaned.slice(0, 150 - ext.length) + ext;
}

function partBytes(body: string, encoding: string): Uint8Array {
  const enc = encoding.toLowerCase();
  if (enc.includes("base64")) {
    try {
      return bytesFromBinaryString(atob(body.replace(/[^A-Za-z0-9+/=]/g, "")));
    } catch {
      return new Uint8Array();
    }
  }
  if (enc.includes("quoted-printable")) {
    const unfolded = body.replace(/=\r?\n/g, "");
    return bytesFromBinaryString(
      unfolded.replace(/=([0-9A-Fa-f]{2})/g, (_m, h: string) =>
        String.fromCharCode(parseInt(h, 16)),
      ),
    );
  }
  return new TextEncoder().encode(body);
}

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "message/rfc822": ".eml",
};

function collectAttachments(raw: string, depth: number, out: EmailAttachmentPart[]): void {
  if (depth > 8) return;
  const split = splitHeadersBody(raw);
  if (!split) return;
  const map = headerMap(split.headers);
  const contentType = map.get("content-type") ?? "";
  const disposition = map.get("content-disposition") ?? "";
  const boundary = boundaryOf(contentType);

  if (/multipart\//i.test(contentType) && boundary) {
    for (const part of splitMultipart(split.body, boundary))
      collectAttachments(part, depth + 1, out);
    return;
  }

  const type = (contentType.split(";")[0] || "application/octet-stream").trim().toLowerCase();
  const named = headerParam(disposition, "filename") || headerParam(contentType, "name");
  const isAttachment = /^\s*attachment/i.test(disposition);
  const isText = type === "text/plain" || type === "text/html";
  // Message text itself is not a file. A named part, an "attachment" part, or any
  // non-text part (images, PDFs, forwarded emails) is.
  if (!named && !isAttachment && (isText || !contentType)) return;
  if (!named && /multipart\//i.test(type)) return;

  const body = split.body.replace(/\r?\n$/, "");
  const bytes = partBytes(body, map.get("content-transfer-encoding") ?? "");
  if (!bytes.length) return;
  const fallback = `attachment-${out.length + 1}${EXT_BY_TYPE[type] ?? ""}`;
  out.push({ name: safeAttachmentName(named, fallback), type, bytes });
}

/** Files attached to a raw RFC822 email (in message order). */
export function extractEmailAttachments(raw: string, maxCount = 20): EmailAttachmentPart[] {
  const out: EmailAttachmentPart[] = [];
  const text = raw.split("\u0000").join("");
  if (!looksLikeMimeDump(text.replace(/\r\n/g, "\n").trim())) return out;
  collectAttachments(text, 0, out);
  return out.slice(0, maxCount);
}

/**
 * Repair text whose UTF-8 bytes were read as Latin-1 ("WeÃ¢Â€Â™re" → "We’re"). Text that is already
 * fine, or that is real Latin-1, is returned unchanged.
 */
export function repairMojibake(value: string): string {
  if (!value) return value;
  // A UTF-8 lead byte followed by continuation bytes (a folded header may have put spaces between).
  return value.replace(/[\u00c2-\u00f4](?: ?[\u0080-\u00bf]){1,3}/g, (seq) => {
    const chars = seq.replace(/ /g, "");
    const bytes = Uint8Array.from(chars, (c) => c.charCodeAt(0));
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return seq;
    }
  });
}

/** Email header (subject, sender name) as readable text: =?charset?…?= words and mojibake fixed. */
export function readableHeader(value: string): string {
  return repairMojibake(decodeHeaderWords(value || ""))
    .replace(/\s+/g, " ")
    .trim();
}
