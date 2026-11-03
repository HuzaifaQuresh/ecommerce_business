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
  const match = contentType.match(/boundary="([^"]+)"/i) || contentType.match(/boundary=([^;\s]+)/i);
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
    return looksQuotedPrintable(raw) ? { plain: decodeQuotedPrintable(raw), html: "" } : { plain: "", html: "" };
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
  const text = input.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\u0000/g, "").trim();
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
