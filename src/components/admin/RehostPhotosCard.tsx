import { useEffect, useRef, useState } from "react";
import { ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { rehostProductPhotos } from "@/api/product-photos";
import { ensureWriteSession } from "@/lib/auth-session";

/**
 * "Photos on other websites" — one click copies every product photo that is still loaded from
 * Daraz / digilog.pk / swst.pk / … into our own storage. Hidden when there is nothing to copy.
 */
export function RehostPhotosCard({ onDone }: { onDone?: () => void }) {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [failed, setFailed] = useState<{ slug: string; url: string; reason: string }[]>([]);
  const stopRef = useRef(false);

  useEffect(() => {
    rehostProductPhotos({ data: { dryRun: true } })
      .then((r) => setRemaining(r.remaining))
      .catch(() => setRemaining(null));
  }, []);

  if (!remaining && !running && !done) return null;

  const start = async () => {
    stopRef.current = false;
    setRunning(true);
    const skip = new Set(failed.map((f) => f.slug));
    try {
      await ensureWriteSession();
      for (let round = 0; round < 300 && !stopRef.current; round++) {
        const r = await rehostProductPhotos({ data: { batch: 4, skip: [...skip] } });
        r.failed.forEach((f) => skip.add(f.slug));
        setFailed((prev) => [...prev, ...r.failed]);
        setDone((n) => n + r.updated);
        setRemaining(r.remaining);
        // Failed products are skipped next round, so every round makes progress.
        if (r.remaining === 0 || (r.updated === 0 && r.failed.length === 0)) break;
      }
      toast.success("Photos copied to SmartZone storage");
      onDone?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not copy photos");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ImageDown className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="text-sm font-semibold text-[#0B192C]">
              {remaining
                ? `${remaining} products use photos from other websites (Daraz, digilog.pk, …)`
                : "All product photos are on SmartZone storage"}
            </p>
            <p className="text-xs text-slate-600">
              If those websites delete or block a photo, it breaks on our shop. Copy them to our own
              storage once — the products are updated automatically.
              {done ? ` Copied so far: ${done} products.` : ""}
            </p>
          </div>
        </div>
        {remaining ? (
          running ? (
            <Button variant="outline" onClick={() => (stopRef.current = true)}>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Copying… (stop)
            </Button>
          ) : (
            <Button className="bg-[#0052B4] hover:bg-[#00448f]" onClick={start}>
              Copy photos to our storage
            </Button>
          )
        ) : null}
      </div>
      {failed.length ? (
        <details className="mt-3 text-xs text-slate-700">
          <summary className="cursor-pointer font-semibold">
            {failed.length} photos could not be copied — upload these by hand
          </summary>
          <ul className="mt-2 max-h-40 space-y-1 overflow-auto">
            {failed.map((f, i) => (
              <li key={`${f.slug}-${i}`}>
                <span className="font-medium">{f.slug}</span> — {f.reason}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
