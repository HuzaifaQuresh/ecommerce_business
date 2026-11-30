import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getLcscIntegrationStatus,
  sendLcscApiApplicationEmail,
  sendLcscFollowUpEmail,
} from "@/api/lcsc-admin";
import { SectionCard } from "@/components/site/PageLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Mail, ExternalLink, Copy } from "lucide-react";
import { toast } from "sonner";

export function LcscIntegrationCard() {
  const status = useQuery({
    queryKey: ["lcsc-integration"],
    queryFn: () => getLcscIntegrationStatus(),
  });

  const followUp = useMutation({
    mutationFn: () => sendLcscFollowUpEmail(),
    onSuccess: (data) => {
      if (data.delivered) {
        toast.success(`Follow-up sent to ${data.supportEmail}`);
      } else if (data.composeUrl) {
        window.open(data.composeUrl, "_blank", "noopener,noreferrer");
        toast.warning(data.detail || "Open compose to send follow-up to LCSC.");
      } else {
        toast.error(data.detail || "Could not send email");
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const send = useMutation({
    mutationFn: () => sendLcscApiApplicationEmail(),
    onSuccess: (data) => {
      if (data.delivered) {
        toast.success(`Application email sent to ${data.supportEmail}`);
      } else if (data.composeUrl) {
        window.open(data.composeUrl, "_blank", "noopener,noreferrer");
        toast.warning(data.detail || "Open Gmail compose to send the application to LCSC.");
      } else {
        toast.error(data.detail || "Could not send email");
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const copyBody = async () => {
    const body = status.data?.applicationBody;
    if (!body) return;
    try {
      await navigator.clipboard.writeText(body);
      toast.success("Application text copied");
    } catch {
      toast.error("Copy failed");
    }
  };

  return (
    <SectionCard
      title="LCSC API (BOM pricing)"
      description="Application submitted — wire keys when LCSC approves."
    >
      {status.isLoading ? (
        <p className="text-xs text-slate-500">Loading…</p>
      ) : status.data ? (
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
            <p>
              <span className="font-semibold text-slate-900">Customer ID:</span>{" "}
              <code className="font-mono">{status.data.customerId}</code>
            </p>
            <p className="mt-1">
              <span className="font-semibold text-slate-900">Portal status:</span>{" "}
              {status.data.lcscConfigured
                ? "Approved — keys in Worker"
                : "Under review (Agent application submitted)"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px]">
            <span
              className={
                status.data.lcscConfigured
                  ? "rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800"
                  : "rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-900"
              }
            >
              {status.data.lcscConfigured ? "API keys configured" : "Awaiting LCSC API keys"}
            </span>
            <span className="text-slate-500">{status.data.lcscHint}</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="default"
              disabled={followUp.isPending}
              onClick={() => followUp.mutate()}
            >
              {followUp.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Mail className="mr-2 h-4 w-4" />
              )}
              Email LCSC follow-up
            </Button>
            <Button type="button" size="sm" variant="secondary" disabled={send.isPending} onClick={() => send.mutate()}>
              {send.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Mail className="mr-2 h-4 w-4" />
              )}
              Full application email
            </Button>
            <Button type="button" size="sm" variant="outline" asChild>
              <a href={status.data.applyUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                View application
              </a>
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => void copyBody()}>
              <Copy className="mr-2 h-4 w-4" />
              Copy application text
            </Button>
          </div>

          <p className="text-[10px] text-slate-500">{status.data.mailHint}</p>
          <p className="text-[10px] text-slate-500">
            After approval, set Worker secrets:{" "}
            <code className="font-mono">npx wrangler secret put LCSC_API_KEY</code> and{" "}
            <code className="font-mono">LCSC_API_SECRET</code>.
          </p>

          <Textarea
            readOnly
            className="min-h-[160px] text-[10px] font-mono leading-relaxed"
            value={status.data.applicationBody}
          />
        </div>
      ) : (
        <p className="text-xs text-rose-600">Could not load LCSC status.</p>
      )}
    </SectionCard>
  );
}