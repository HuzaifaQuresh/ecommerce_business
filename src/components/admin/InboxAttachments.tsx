import { useState } from "react";
import { Download, Eye, FileText, ImageIcon, Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fetchInboxAttachment } from "@/api/inbox";
import {
  canPreviewInboxAttachment,
  formatAttachmentSize,
  type InboxAttachment,
} from "@/lib/inbox-attachments";

function base64ToBlob(base64: string, type: string): Blob {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Files a customer attached to their email. Bytes are fetched only when staff click (staff-only
 * server function). Photos and PDFs can be opened in a new tab; every other type is download-only
 * so an attached web page or script never runs inside the admin site.
 */
export function InboxAttachments({
  messageId,
  attachments,
}: {
  messageId: string;
  attachments: InboxAttachment[];
}) {
  const [busy, setBusy] = useState<string | null>(null);
  if (!attachments.length) return null;

  const run = async (file: InboxAttachment, mode: "open" | "download") => {
    const key = `${file.n}:${mode}`;
    // Open the tab now (inside the click) so pop-up blockers allow it.
    const tab = mode === "open" ? window.open("", "_blank") : null;
    setBusy(key);
    try {
      const res = await fetchInboxAttachment({ data: { id: messageId, n: file.n } });
      if (mode === "open" && canPreviewInboxAttachment(res.type)) {
        const url = URL.createObjectURL(base64ToBlob(res.base64, res.type));
        if (tab) tab.location.href = url;
        else window.open(url, "_blank", "noopener");
        setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
      } else {
        tab?.close();
        // Octet-stream so the browser saves the file instead of showing it.
        saveBlob(base64ToBlob(res.base64, "application/octet-stream"), res.name);
      }
    } catch (error) {
      tab?.close();
      toast.error(error instanceof Error ? error.message : "Could not open the file");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
        <Paperclip className="h-3.5 w-3.5" />
        {attachments.length === 1 ? "1 file attached" : `${attachments.length} files attached`}
      </p>
      <ul className="space-y-2">
        {attachments.map((file) => {
          const isImage = file.type.startsWith("image/");
          const previewable = canPreviewInboxAttachment(file.type);
          return (
            <li
              key={file.n}
              className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#0052B4]/10 text-[#0052B4]">
                  {isImage ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#0B192C]" title={file.name}>
                    {file.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatAttachmentSize(file.size)}
                    {file.stored ? "" : " · too large to keep here — open the Gmail copy"}
                  </p>
                </div>
              </div>
              {file.stored ? (
                <div className="flex shrink-0 gap-1.5">
                  {previewable ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8"
                      disabled={busy !== null}
                      onClick={() => run(file, "open")}
                    >
                      {busy === `${file.n}:open` ? (
                        <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Eye className="mr-1 h-3.5 w-3.5" />
                      )}
                      Open
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 bg-[#0052B4] hover:bg-[#00448f]"
                    disabled={busy !== null}
                    onClick={() => run(file, "download")}
                  >
                    {busy === `${file.n}:download` ? (
                      <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="mr-1 h-3.5 w-3.5" />
                    )}
                    Download
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
