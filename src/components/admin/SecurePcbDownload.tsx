import { useState } from "react";
import { Copy, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getPcbFileDownloadUrl } from "@/api/pcb-files";
import { cn } from "@/lib/utils";

async function signedUrl(ref: string, fileName?: string): Promise<string> {
  const res = await getPcbFileDownloadUrl({ data: { ref, fileName } });
  return res.url;
}

/**
 * Download a private PCB attachment. A signed link (valid 10 minutes) is requested from the
 * server only when staff click, so customer files are never exposed by a permanent URL.
 */
export function SecurePcbDownload({
  fileRef,
  fileName,
  className,
  showCopy = true,
}: {
  fileRef: string;
  fileName?: string;
  className?: string;
  showCopy?: boolean;
}) {
  const [busy, setBusy] = useState<"download" | "copy" | null>(null);

  const download = async () => {
    setBusy("download");
    try {
      const url = await signedUrl(fileRef, fileName);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not open the file");
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    setBusy("copy");
    try {
      const url = await signedUrl(fileRef, fileName);
      await navigator.clipboard.writeText(url);
      toast.success("Download link copied — it works for 10 minutes");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create a link");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={cn("flex items-center gap-2 shrink-0", className)}>
      <Button
        type="button"
        size="sm"
        onClick={() => void download()}
        disabled={busy !== null}
        className="min-h-[40px] bg-[#0052B4] px-4 font-bold text-white shadow-sm hover:bg-[#003E8A]"
      >
        {busy === "download" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Download className="mr-2 h-4 w-4" />
        )}
        Download file
      </Button>
      {showCopy ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void copy()}
          disabled={busy !== null}
          className="min-h-[40px] border-slate-200 bg-white"
          title="Copy a download link (valid 10 minutes)"
        >
          <Copy className="h-4 w-4 text-slate-600" />
        </Button>
      ) : null}
    </div>
  );
}
