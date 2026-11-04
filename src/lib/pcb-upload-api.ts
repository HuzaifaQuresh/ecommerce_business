const MAX_BYTES = 50 * 1024 * 1024;
const ALLOWED_EXT = /\.(zip|rar|xlsx|xls|csv|txt)$/i;
const BUCKET_NAME = "pcb-files";

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function safeFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "attachment.zip"
  );
}

let bucketEnsured = false;
async function ensureBucket(admin: any) {
  if (bucketEnsured) return;
  try {
    const { data: buckets } = await admin.storage.listBuckets();
    const exists = Array.isArray(buckets) && buckets.some((b: any) => b.name === BUCKET_NAME || b.id === BUCKET_NAME);
    if (!exists) {
      await admin.storage.createBucket(BUCKET_NAME, {
        public: true,
        fileSizeLimit: MAX_BYTES,
      });
    }
    bucketEnsured = true;
  } catch (e) {
    console.warn("ensureBucket pcb-files note:", e);
  }
}

/** Public POST /api/pcb-upload - ZIP/RAR for PCB quote attachments (max 50MB). */
export async function handlePcbUpload(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "content-type",
      },
    });
  }
  if (request.method !== "POST") {
    return json(405, { ok: false, error: "Method not allowed" });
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
  if (!ALLOWED_EXT.test(file.name)) {
    return json(400, { ok: false, error: "Only .ZIP, .RAR, .XLSX, .CSV, or .TXT files are accepted" });
  }
  if (file.size <= 0) {
    return json(400, { ok: false, error: "File is empty" });
  }
  if (file.size > MAX_BYTES) {
    return json(400, { ok: false, error: "File must be 50MB or smaller" });
  }

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await ensureBucket(supabaseAdmin);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const path = `pcb-quotes/${Date.now()}-${safeFileName(file.name)}`;
    
    // Attempt upload to dedicated pcb-files bucket
    let uploadRes = await supabaseAdmin.storage.from(BUCKET_NAME).upload(path, bytes, {
      cacheControl: "86400",
      upsert: false,
      contentType: file.type || "application/octet-stream",
    });

    let targetBucket = BUCKET_NAME;

    // If pcb-files bucket failed, fallback to product-images
    if (uploadRes.error) {
      console.warn("pcb-files upload failed, attempting fallback to product-images:", uploadRes.error.message);
      uploadRes = await supabaseAdmin.storage.from("product-images").upload(path, bytes, {
        cacheControl: "86400",
        upsert: false,
        contentType: "application/octet-stream",
      });
      targetBucket = "product-images";
    }

    if (uploadRes.error) {
      console.warn("pcb upload failed completely:", uploadRes.error.message);
      return json(500, { ok: false, error: `Upload storage error: ${uploadRes.error.message}` });
    }

    const { data } = supabaseAdmin.storage.from(targetBucket).getPublicUrl(path);
    return json(200, {
      ok: true,
      url: data.publicUrl,
      fileName: file.name,
      size: file.size,
    });
  } catch (err: any) {
    console.warn("pcb upload error", err);
    return json(500, { ok: false, error: err?.message || "Upload failed. Try again or email Gerbers after submitting." });
  }
}
