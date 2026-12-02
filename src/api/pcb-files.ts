import { createServerFn } from "@tanstack/react-start";

/** Signed download links live for 10 minutes. */
export const PCB_SIGNED_URL_SECONDS = 600;

/**
 * Staff-only: short-lived signed download URL for a private PCB attachment.
 * Accepts a `pcb-file://…` reference or a legacy public Supabase URL from older messages.
 */
export const getPcbFileDownloadUrl = createServerFn({ method: "POST" })
  .validator((d: { ref: string; fileName?: string }) => ({
    ref: String(d?.ref ?? "").slice(0, 600),
    fileName: String(d?.fileName ?? "").slice(0, 120),
  }))
  .handler(async ({ data }) => {
    const { requireStaff } = await import("@/lib/server-auth");
    await requireStaff();

    const { parsePcbRef, PCB_BUCKET, safePcbFileName } = await import("@/lib/pcb-file-ref");
    const ref = parsePcbRef(data.ref);
    if (!ref) throw new Error("Unknown attachment");

    const { createSupabaseAdminClient } = await import("@/integrations/supabase/client.server");
    const admin = createSupabaseAdminClient();
    const download = data.fileName ? safePcbFileName(data.fileName) : true;

    // Files that used the old public fallback are moved into the private bucket by
    // scripts/migrate-pcb-files.mjs — look there first, then at the original location.
    const candidates =
      ref.bucket === PCB_BUCKET ? [ref] : [{ bucket: PCB_BUCKET, path: ref.path }, ref];
    for (const c of candidates) {
      const { data: signed, error } = await admin.storage
        .from(c.bucket)
        .createSignedUrl(c.path, PCB_SIGNED_URL_SECONDS, { download });
      if (!error && signed?.signedUrl) {
        return { url: signed.signedUrl, expiresIn: PCB_SIGNED_URL_SECONDS };
      }
    }
    throw new Error("File not found — ask the customer to send it again.");
  });
