import { createServerFn } from "@tanstack/react-start";

type RehostResult = {
  /** Products updated in this batch. */
  updated: number;
  /** Photos copied in this batch. */
  copied: number;
  /** Products that still have photos on other websites (after this batch). */
  remaining: number;
  failed: { slug: string; url: string; reason: string }[];
};

/**
 * Staff only: copy product photos hosted on other websites into our own storage and point the
 * product at the copy. Works in small batches (the admin page calls it repeatedly).
 * `dryRun` only counts.
 */
export const rehostProductPhotos = createServerFn({ method: "POST" })
  .validator((d: { batch?: number; dryRun?: boolean; skip?: string[] } | undefined) => ({
    batch: Math.min(Math.max(Math.floor(Number(d?.batch) || 4), 1), 8),
    dryRun: Boolean(d?.dryRun),
    skip: Array.isArray(d?.skip) ? d!.skip.filter((s) => typeof s === "string").slice(0, 500) : [],
  }))
  .handler(async ({ data }): Promise<RehostResult> => {
    const { requireStaff } = await import("@/lib/server-auth");
    await requireStaff();
    const {
      REHOST_BUCKET,
      REHOST_MAX_BYTES,
      externalPhotosOf,
      extForImageType,
      fetchPublicPhoto,
      rehostPath,
    } = await import("@/lib/photo-rehost");
    const { createSupabaseAdminClient } = await import("@/integrations/supabase/client.server");
    const db = createSupabaseAdminClient();

    const { data: rows, error } = await db
      .from("products")
      .select("id,slug,image_url,gallery_urls");
    if (error) throw new Error("Could not read products");
    const skip = new Set(data.skip);
    const pending = (rows ?? []).filter(
      (r) => externalPhotosOf(r as never).length > 0 && !skip.has(String(r.slug)),
    );
    if (data.dryRun) return { updated: 0, copied: 0, remaining: pending.length, failed: [] };

    const failed: RehostResult["failed"] = [];
    let updated = 0;
    let copied = 0;
    for (const row of pending.slice(0, data.batch)) {
      const slug = String(row.slug);
      const map = new Map<string, string>();
      for (const url of externalPhotosOf(row as never)) {
        try {
          const res = await fetchPublicPhoto(url);
          if (!res.ok) throw new Error(`website answered ${res.status}`);
          const ext = extForImageType(res.headers.get("content-type") ?? "");
          if (!ext) throw new Error("not a photo");
          const bytes = new Uint8Array(await res.arrayBuffer());
          if (!bytes.length || bytes.length > REHOST_MAX_BYTES) throw new Error("photo too large");
          const path = await rehostPath(slug, url, ext);
          const { error: upErr } = await db.storage.from(REHOST_BUCKET).upload(path, bytes, {
            contentType: res.headers.get("content-type") ?? `image/${ext}`,
            cacheControl: "31536000",
            upsert: true,
          });
          if (upErr) throw new Error(upErr.message);
          map.set(url, db.storage.from(REHOST_BUCKET).getPublicUrl(path).data.publicUrl);
          copied++;
        } catch (e) {
          failed.push({ slug, url, reason: e instanceof Error ? e.message : String(e) });
        }
      }
      if (!map.size) continue;
      const swap = (u: string | null | undefined) => (u ? (map.get(u.trim()) ?? u) : u);
      const { error: updErr } = await db
        .from("products")
        .update({
          image_url: swap(row.image_url as string | null),
          gallery_urls: ((row.gallery_urls as string[] | null) ?? []).map((u) => swap(u) as string),
        } as never)
        .eq("id", row.id);
      if (updErr) failed.push({ slug, url: "(save)", reason: updErr.message });
      else updated++;
    }

    // Count again (failed photos stay external and are reported, not retried forever).
    const failedSlugs = new Set(failed.map((f) => f.slug));
    const remaining = pending.filter(
      (r, i) => i >= data.batch || failedSlugs.has(String(r.slug)),
    ).length;
    return { updated, copied, remaining, failed };
  });
