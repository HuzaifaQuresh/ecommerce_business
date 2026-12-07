import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ImagePlus, Link2, Loader2, RefreshCw, Search, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { compressAndConvertToWebP } from "@/lib/image-optimizer";
import { uploadImageBlob } from "@/lib/upload-image";
import { cn } from "@/lib/utils";

const BUCKET = "product-images";
const IMAGE_EXT = /\.(webp|png|jpe?g|gif|avif|svg)$/i;
/** Folders the admin uploaders write to (see ImageOptimizerUploader / upload-image). */
const MAX_FOLDERS = 8;

export type MediaItem = { url: string; name: string; createdAt?: string };

function nameFromUrl(url: string): string {
  try {
    return decodeURIComponent(
      new URL(url, "https://smartzone.pk").pathname.split("/").pop() || url,
    );
  } catch {
    return url;
  }
}

/** Images already uploaded to the public product-images bucket, newest first. */
async function listBucketImages(): Promise<MediaItem[]> {
  if (!isSupabaseConfigured()) return [];
  const store = supabase.storage.from(BUCKET);
  const opts = { limit: 200, sortBy: { column: "created_at", order: "desc" } as const };
  const { data: top, error } = await store.list("", opts);
  if (error) throw new Error(error.message);
  const files: { path: string; created_at?: string }[] = [];
  const folders: string[] = [];
  for (const entry of top ?? []) {
    if (entry.id == null) folders.push(entry.name);
    else if (IMAGE_EXT.test(entry.name))
      files.push({ path: entry.name, created_at: entry.created_at ?? undefined });
  }
  const nested = await Promise.all(
    folders.slice(0, MAX_FOLDERS).map(async (folder) => {
      const { data } = await store.list(folder, opts);
      return (data ?? [])
        .filter((e) => e.id != null && IMAGE_EXT.test(e.name))
        .map((e) => ({ path: `${folder}/${e.name}`, created_at: e.created_at ?? undefined }));
    }),
  );
  return [...files, ...nested.flat()]
    .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")))
    .map((f) => ({
      url: store.getPublicUrl(f.path).data.publicUrl,
      name: f.path.split("/").pop() ?? f.path,
      createdAt: f.created_at,
    }));
}

/** Compress to WebP and upload; returns the public URL. */
async function uploadMediaFile(file: File, folder = "products"): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  const res = await compressAndConvertToWebP(file, { maxWidth: 1600, maxHeight: 1600 });
  return uploadImageBlob(res.blob, { folder, fileName: file.name });
}

/**
 * Media library grid: uploaded images + images already used on products.
 * With `onPick` it works as a picker; without it, clicking an image copies its link.
 */
export function MediaLibrary({
  onPick,
  selectedUrl,
  extraUrls = [],
}: {
  onPick?: (url: string) => void;
  selectedUrl?: string;
  extraUrls?: string[];
}) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(await listBucketImages());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the media library.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const all = useMemo(() => {
    const seen = new Set<string>();
    const out: MediaItem[] = [];
    for (const item of [...items, ...extraUrls.map((url) => ({ url, name: nameFromUrl(url) }))]) {
      const url = item.url?.trim();
      if (!url || seen.has(url) || url.startsWith("data:")) continue;
      seen.add(url);
      out.push(item);
    }
    const q = query.trim().toLowerCase();
    return q ? out.filter((i) => i.name.toLowerCase().includes(q)) : out;
  }, [items, extraUrls, query]);

  const choose = (url: string) => {
    if (onPick) {
      onPick(url);
      return;
    }
    void navigator.clipboard?.writeText(url).then(
      () => toast.success("Image link copied"),
      () => toast.message(url),
    );
  };

  const onFiles = async (files: FileList | null) => {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of list.slice(0, 10)) urls.push(await uploadMediaFile(file));
      setItems((prev) => [
        ...urls.map((url) => ({
          url,
          name: nameFromUrl(url),
          createdAt: new Date().toISOString(),
        })),
        ...prev,
      ]);
      toast.success(urls.length === 1 ? "Image uploaded" : `${urls.length} images uploaded`);
      if (onPick && urls.length === 1) onPick(urls[0]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const applyLink = () => {
    const url = linkUrl.trim();
    if (!/^https:\/\/\S+$/i.test(url)) {
      toast.error("Paste a full https:// image link.");
      return;
    }
    setLinkUrl("");
    choose(url);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search images by name"
            className="pl-8"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => void load()}
          title="Refresh"
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
        </Button>
        <Button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="bg-[#FF7A00] text-white hover:bg-[#E56E00]"
        >
          {uploading ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : (
            <Upload className="mr-1.5 h-4 w-4" />
          )}
          Upload
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => void onFiles(e.target.files)}
        />
      </div>

      <div
        className="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void onFiles(e.dataTransfer.files);
        }}
      >
        Drag photos here to upload. They are compressed to WebP automatically.
      </div>

      {onPick ? (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), applyLink())}
              placeholder="…or paste an image link (https://)"
              className="pl-8"
            />
          </div>
          <Button type="button" variant="outline" onClick={applyLink}>
            Use link
          </Button>
        </div>
      ) : null}

      {error ? (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>
      ) : loading && !all.length ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="aspect-square animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      ) : !all.length ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {query ? "No images match this search." : "No images yet. Upload your first photo."}
        </p>
      ) : (
        <ul className="grid max-h-[50vh] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-6">
          {all.map((item) => {
            const active = selectedUrl === item.url;
            return (
              <li key={item.url}>
                <button
                  type="button"
                  onClick={() => choose(item.url)}
                  title={item.name}
                  className={cn(
                    "group relative block aspect-square w-full overflow-hidden rounded-md border bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7A00]",
                    active ? "ring-2 ring-[#FF7A00]" : "hover:border-[#FF7A00]",
                  )}
                >
                  <img
                    src={item.url}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-contain p-1"
                  />
                  {active ? (
                    <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-[#FF7A00] text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  ) : null}
                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-1 py-0.5 text-[10px] text-white opacity-0 group-hover:opacity-100">
                    {item.name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function MediaPickerDialog({
  open,
  onOpenChange,
  onPick,
  title = "Choose image",
  selectedUrl,
  extraUrls,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (url: string) => void;
  title?: string;
  selectedUrl?: string;
  extraUrls?: string[];
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Pick a photo from your media library, upload a new one, or paste a link.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <MediaLibrary
            selectedUrl={selectedUrl}
            extraUrls={extraUrls}
            onPick={(url) => {
              onPick(url);
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/** Image box with preview + "Choose image" (media library) + remove. */
export function ImagePickField({
  value,
  onChange,
  help,
  title,
  extraUrls,
  compact = false,
}: {
  value: string;
  onChange: (url: string) => void;
  help?: string;
  title?: string;
  extraUrls?: string[];
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div
        className={cn(
          "rounded-lg border border-dashed bg-muted/30 p-2",
          compact && "flex items-center gap-3",
        )}
      >
        <div
          className={cn(
            "relative grid place-items-center overflow-hidden rounded-md bg-muted text-xs text-muted-foreground",
            compact ? "h-16 w-20 shrink-0" : "h-40 w-full",
          )}
        >
          {value ? (
            <>
              <img src={value} alt="" className="h-full w-full bg-white object-contain" />
              <button
                type="button"
                onClick={() => onChange("")}
                aria-label="Remove image"
                className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            "No image"
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn(!compact && "mx-auto mt-2 flex")}
          onClick={() => setOpen(true)}
        >
          <ImagePlus className="mr-1.5 h-4 w-4" />
          {value ? "Change image" : "Choose image"}
        </Button>
      </div>
      {help ? <p className="mt-1 text-xs text-muted-foreground">{help}</p> : null}
      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        onPick={onChange}
        title={title}
        selectedUrl={value}
        extraUrls={extraUrls}
      />
    </div>
  );
}
