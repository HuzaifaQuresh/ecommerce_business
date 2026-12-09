// Shared by the site worker and the email worker (workers/inbox.ts) — keep this file free of
// path-alias imports so both builds can use it.

/** A file that came attached to an inbound email (bytes kept privately in inbox storage). */
export type InboxAttachment = {
  /** Position in the email, used in the storage key. */
  n: number;
  name: string;
  type: string;
  size: number;
  /** false = too large or could not be saved; staff should open the Gmail copy. */
  stored: boolean;
};

/** Largest single attachment kept in inbox storage (storage limit is 25 MiB per file). */
export const MAX_INBOX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
/** Most attachments kept from one email. */
export const MAX_INBOX_ATTACHMENTS = 20;

export function inboxAttachmentKey(messageId: string, n: number): string {
  return `inbox:att:${messageId.replace(/^msg:/, "")}:${n}`;
}

export function inboxAttachmentPrefix(messageId: string): string {
  return `inbox:att:${messageId.replace(/^msg:/, "")}:`;
}

/**
 * Types safe to open inside the admin site (rendered by the browser's image / PDF viewer).
 * Everything else — HTML, SVG, scripts, office files, archives — is download-only.
 */
export function canPreviewInboxAttachment(type: string): boolean {
  return /^(image\/(png|jpe?g|gif|webp|bmp)|application\/pdf)$/i.test(type.trim());
}

export function formatAttachmentSize(bytes: number): string {
  if (!(bytes > 0)) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
