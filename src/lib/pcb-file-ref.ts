/**
 * Private PCB attachment references (pure; unit-tested in tests/pcb-file-ref.test.ts).
 *
 * Customer Gerber/BOM/CPL files live in the PRIVATE `pcb-files` bucket. Messages and quotes store a
 * reference `pcb-file://pcb-files/pcb-quotes/<yyyy-mm>/<uuid>-<name>` — never a public URL.
 * Staff open files through a short-lived signed URL (src/api/pcb-files.ts).
 */
import { decodeTextFile, looksLikeUtf16Text } from "@/lib/text-table";

export const PCB_BUCKET = "pcb-files";
export const PCB_REF_PREFIX = "pcb-file://";
/** Buckets old messages may point at (product-images was a public fallback before Dec 2026). */
const LEGACY_BUCKETS = new Set([PCB_BUCKET, "product-images"]);

export type PcbStorageRef = { bucket: string; path: string };

const PATH_RE = /^pcb-quotes\/[A-Za-z0-9._\/-]{1,240}$/;

export function isSafePcbPath(path: string): boolean {
  return PATH_RE.test(path) && !path.includes("..") && !path.includes("//");
}

export function safePcbFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^[-.]+|-+$/g, "")
      .slice(0, 80) || "attachment.zip"
  );
}

/** New object path: unguessable (random UUID), grouped by month. */
export function newPcbObjectPath(
  fileName: string,
  now = new Date(),
  id = crypto.randomUUID(),
): string {
  const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  return `pcb-quotes/${month}/${id}-${safePcbFileName(fileName)}`;
}

export function toPcbRef(path: string, bucket = PCB_BUCKET): string {
  return `${PCB_REF_PREFIX}${bucket}/${path}`;
}

/**
 * Parse a `pcb-file://bucket/path` reference, or a legacy Supabase public URL
 * (`…/storage/v1/object/public/<bucket>/pcb-quotes/…`). Anything else → null.
 */
export function parsePcbRef(value: string | null | undefined): PcbStorageRef | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;

  if (raw.startsWith(PCB_REF_PREFIX)) {
    const rest = raw.slice(PCB_REF_PREFIX.length);
    const slash = rest.indexOf("/");
    if (slash < 1) return null;
    const bucket = rest.slice(0, slash);
    const path = rest.slice(slash + 1).split(/[?#\s]/)[0];
    if (!LEGACY_BUCKETS.has(bucket) || !isSafePcbPath(path)) return null;
    return { bucket, path };
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !url.hostname.endsWith(".supabase.co")) return null;
  const m = url.pathname.match(/^\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+)$/);
  if (!m) return null;
  const bucket = m[1];
  const path = decodeURIComponent(m[2]);
  if (!LEGACY_BUCKETS.has(bucket) || !isSafePcbPath(path)) return null;
  return { bucket, path };
}

/** Only our own storage references are accepted from the public quote form. */
export function sanitizeAttachmentRef(value: unknown): string | null {
  const ref = parsePcbRef(typeof value === "string" ? value : "");
  return ref ? toPcbRef(ref.path, ref.bucket) : null;
}

/** First PCB file reference in a message body (new refs or legacy public URLs). */
export function findPcbRefInText(body: string): { ref: PcbStorageRef; raw: string } | null {
  const candidates = body.match(/pcb-file:\/\/\S+|https:\/\/\S+/gi) ?? [];
  for (const candidate of candidates) {
    const cleaned = candidate.replace(/[)>,.\]]+$/, "");
    const ref = parsePcbRef(cleaned);
    if (ref) return { ref, raw: cleaned };
  }
  return null;
}

/**
 * Allowed uploads: Gerber/project archives, BOM/CPL tables (incl. KiCad .pos) and — for design /
 * equipment requests only — a PDF or image (sketch, block diagram, spec sheet).
 * RAR is stored but not analysed.
 */
export const PCB_UPLOAD_MAX_BYTES = 50 * 1024 * 1024;
export const PCB_UPLOAD_EXT = /\.(zip|rar|xlsx|xls|csv|txt|pos|pdf|png|jpe?g)$/i;
/** Document / image types, only accepted with upload_type "project_docs". */
export const PCB_DOC_EXT = /\.(pdf|png|jpe?g)$/i;

/** Check the file's first bytes match its extension (stops renamed executables / HTML). */
export function sniffMatchesExtension(name: string, head: Uint8Array): boolean {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const zip = head[0] === 0x50 && head[1] === 0x4b && [0x03, 0x05, 0x07].includes(head[2]);
  const rar = head[0] === 0x52 && head[1] === 0x61 && head[2] === 0x72 && head[3] === 0x21;
  const ole = head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0;
  if (ext === "zip" || ext === "xlsx") return zip;
  if (ext === "rar") return rar;
  if (ext === "pdf")
    return head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46;
  if (ext === "png")
    return head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  if (ext === "jpg" || ext === "jpeg")
    return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (ext === "xls") return ole;
  if (ext === "csv" || ext === "txt" || ext === "pos") {
    // Text (UTF-8, or UTF-16 as exported by EasyEDA / Excel "Unicode text"), not HTML/script.
    const utf16 = looksLikeUtf16Text(head);
    if (!utf16 && head.includes(0)) return false;
    const start = decodeTextFile(head).trimStart().toLowerCase();
    return (
      !start.startsWith("<!doctype") && !start.startsWith("<html") && !start.startsWith("<script")
    );
  }
  return false;
}
