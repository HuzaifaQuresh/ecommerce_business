import { hydrateSupabaseServerEnv } from "@/lib/hydrate-server-env";
import {
  PCB_BUCKET,
  PCB_DOC_EXT,
  PCB_UPLOAD_EXT,
  PCB_UPLOAD_MAX_BYTES,
  newPcbObjectPath,
  sniffMatchesExtension,
  toPcbRef,
} from "@/lib/pcb-file-ref";

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

const CONTENT_TYPES: Record<string, string> = {
  zip: "application/zip",
  rar: "application/vnd.rar",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  csv: "text/csv",
  txt: "text/plain",
  pos: "text/plain",
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

let bucketEnsured = false;
/** Make sure the bucket exists and is PRIVATE (also flips an old public bucket to private). */
async function ensurePrivateBucket(admin: any) {
  if (bucketEnsured) return;
  try {
    const { data: bucket } = await admin.storage.getBucket(PCB_BUCKET);
    if (!bucket) {
      await admin.storage.createBucket(PCB_BUCKET, {
        public: false,
        fileSizeLimit: PCB_UPLOAD_MAX_BYTES,
      });
    } else if (bucket.public) {
      await admin.storage.updateBucket(PCB_BUCKET, {
        public: false,
        fileSizeLimit: PCB_UPLOAD_MAX_BYTES,
      });
    }
    bucketEnsured = true;
  } catch (e) {
    console.warn("ensurePrivateBucket pcb-files:", e);
  }
}

/**
 * Public POST /api/pcb-upload — customer PCB quote attachments (≤ 50 MB).
 * Files go to the PRIVATE `pcb-files` bucket; the response carries a storage reference, not a URL.
 * Staff download through short-lived signed URLs (src/api/pcb-files.ts).
 */
export async function handlePcbUpload(request: Request): Promise<Response> {
  hydrateSupabaseServerEnv();
  if (request.method !== "POST") {
    return json(405, { ok: false, error: "Method not allowed" });
  }

  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > PCB_UPLOAD_MAX_BYTES + 1024 * 1024) {
    return json(413, { ok: false, error: "File must be 50MB or smaller" });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, { ok: false, error: "Invalid upload payload" });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return json(400, { ok: false, error: "Choose a .ZIP, .RAR, .XLSX, .CSV, or .TXT file" });
  }
  if (!PCB_UPLOAD_EXT.test(file.name)) {
    return json(400, {
      ok: false,
      error:
        "Only .ZIP, .RAR, .XLSX, .XLS, .CSV, .TXT, .POS, .PDF, .PNG or .JPG files are accepted",
    });
  }
  if (file.size <= 0) return json(400, { ok: false, error: "File is empty" });
  if (file.size > PCB_UPLOAD_MAX_BYTES) {
    return json(400, { ok: false, error: "File must be 50MB or smaller" });
  }

  const uploadType = String(form.get("upload_type") || "");
  if (PCB_DOC_EXT.test(file.name) && uploadType !== "project_docs") {
    return json(400, {
      ok: false,
      error: "PDF and image files can only be attached as a sketch or specification.",
    });
  }
  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  if (uploadType === "gerber" && !/\.zip$/i.test(file.name)) {
    return json(400, {
      ok: false,
      error: "Gerber uploads must be a .zip archive (standard PCB fab export).",
    });
  }
  if (!sniffMatchesExtension(file.name, head)) {
    return json(400, {
      ok: false,
      error: "The file content does not match its type. Please export it again.",
    });
  }

  try {
    // One client per upload: Workers reject promises reused across requests.
    const { createSupabaseAdminClient } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = createSupabaseAdminClient();
    await ensurePrivateBucket(supabaseAdmin);

    const ext = file.name.toLowerCase().split(".").pop() ?? "";
    const path = newPcbObjectPath(file.name);
    const bytes = new Uint8Array(await file.arrayBuffer());

    // No fallback to another bucket: a failed private upload must never land somewhere public.
    const { error } = await supabaseAdmin.storage.from(PCB_BUCKET).upload(path, bytes, {
      cacheControl: "0",
      upsert: false,
      contentType: CONTENT_TYPES[ext] ?? "application/octet-stream",
    });
    if (error) {
      console.warn("pcb upload failed:", error.message);
      return json(500, {
        ok: false,
        error: "Upload failed. Your quote still works — attach the file by email or WhatsApp.",
      });
    }

    const ref = toPcbRef(path);
    // `url` kept for older browser tabs; it now holds the private reference, not a public link.
    return json(200, { ok: true, ref, url: ref, fileName: file.name, size: file.size });
  } catch (err) {
    console.warn("pcb upload error", err);
    return json(500, {
      ok: false,
      error: "Upload failed. Try again or email Gerbers after submitting.",
    });
  }
}
