import { useRef, useState } from "react";
import { Image as ImageIcon, Loader2, Upload, X } from "lucide-react";
import { compressAndConvertToWebP } from "@/lib/image-optimizer";
import { uploadImageBlob } from "@/lib/upload-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

/** Optional line image — leave empty for text-only quotation rows. */
export function QuoteLineImage({
  value,
  onChange,
}: {
  value: string | null | undefined;
  onChange: (url: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const preview = (value || "").trim();
  const urlField = preview.startsWith("data:") ? "" : preview;

  const processFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose a PNG, JPG, or WebP image");
      return;
    }
    setBusy(true);
    try {
      const result = await compressAndConvertToWebP(file, {
        maxWidth: 800,
        maxHeight: 800,
        quality: 0.82,
        targetFormat: "image/webp",
      });
      const publicUrl = await uploadImageBlob(result.blob, {
        folder: "quotes",
        fileName: "quote-line",
      });
      onChange(publicUrl);
      toast.success(`Image ready (${result.savingsPct}% smaller)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-start gap-2 min-w-[200px]">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className={cn(
          "relative h-14 w-14 shrink-0 overflow-hidden rounded-md border bg-slate-50 grid place-items-center text-slate-400 hover:border-[#0052B4]/50 transition",
        )}
        aria-label={preview ? "Change line image" : "Upload line image"}
      >
        {preview ? (
          <img src={preview} alt="" className="h-full w-full object-contain object-center" />
        ) : (
          <ImageIcon className="h-4 w-4" />
        )}
        {busy ? (
          <span className="absolute inset-0 grid place-items-center bg-white/70">
            <Loader2 className="h-4 w-4 animate-spin text-[#0052B4]" />
          </span>
        ) : null}
      </button>
      <div className="min-w-0 flex-1 space-y-1">
        <Input
          className="h-8 text-xs"
          placeholder="Optional image URL"
          value={urlField}
          onChange={(e) => onChange(e.target.value.trim() || null)}
        />
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-[11px] px-2"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <Upload className="h-3 w-3 mr-1" /> Upload
          </Button>
          {preview ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-[11px] px-2 text-muted-foreground"
              onClick={() => onChange(null)}
            >
              <X className="h-3 w-3 mr-1" /> No image
            </Button>
          ) : null}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void processFile(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}
