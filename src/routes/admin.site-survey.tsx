import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  deleteInboxMessageFn,
  fetchInboxMessages,
  forwardSiteSurveyFn,
  replyInboxMessageFn,
  updateInboxStatus,
  updateSiteSurveyFn,
} from "@/api/inbox";
import {
  SURVEY_STAGES,
  inboxReplyAttribution,
  inboxSourceLabel,
  isSiteSurveyMessage,
  surveyMapsUrl,
  surveyStageLabel,
  surveyStageOf,
  type InboxMessage,
  type InboxStatus,
  type SurveyStage,
} from "@/lib/inbox";
import { readableEmailBody } from "@/lib/email-text";
import { usePersistedDraft } from "@/hooks/usePersistedDraft";
import { useAuth } from "@/hooks/useAuth";
import { DashboardPageHeader, EmptyState, SectionCard } from "@/components/site/PageLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  ClipboardList,
  ExternalLink,
  MapPin,
  MessageCircle,
  RefreshCw,
  Reply,
  Send,
  Trash2,
  UserPlus,
} from "lucide-react";

export const Route = createFileRoute("/admin/site-survey")({
  component: AdminSiteSurvey,
});

function stageBadgeClass(stage: SurveyStage): string {
  if (stage === "new") return "bg-orange-100 text-orange-800 border-orange-200";
  if (stage === "contacted") return "bg-sky-100 text-sky-800 border-sky-200";
  if (stage === "scheduled" || stage === "on_site") {
    return "bg-amber-100 text-amber-900 border-amber-200";
  }
  if (stage === "quote_sent") return "bg-violet-100 text-violet-800 border-violet-200";
  if (stage === "won") return "bg-emerald-100 text-emerald-800 border-emerald-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

function whatsappHref(phone?: string): string | null {
  if (!phone?.trim()) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const normalized = digits.startsWith("92") ? digits : digits.startsWith("0") ? `92${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

function toLocalInputValue(iso?: string): string {
  if (!iso?.trim()) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInputValue(value: string): string {
  if (!value.trim()) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString();
}

function AdminSiteSurvey() {
  const { canSendCustomerEmail, isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<"all" | SurveyStage>("all");
  const [mobilePane, setMobilePane] = useState<"list" | "detail">("list");
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());

  const inbox = useQuery({
    queryKey: ["admin-inbox"],
    queryFn: () => fetchInboxMessages({ data: { fresh: Date.now() } }),
    refetchInterval: 20_000,
  });

  const update = useMutation({
    mutationFn: (payload: { id: string; status: InboxStatus }) => updateInboxStatus({ data: payload }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-inbox"] }),
    onError: (error: Error) => {
      if (/message not found/i.test(error.message)) return;
      toast.error(error.message);
    },
  });

  const patchSurvey = useMutation({
    mutationFn: (payload: {
      id: string;
      survey_stage?: SurveyStage;
      assignee_email?: string;
      visit_at?: string;
      internal_notes?: string;
      markRead?: boolean;
    }) => updateSiteSurveyFn({ data: payload }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-inbox"] });
      toast.success("Survey updated");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteInboxMessageFn({ data: { id } }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["admin-inbox"] });
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      const previous = qc.getQueryData<InboxMessage[]>(["admin-inbox"]);
      const remaining = (previous ?? []).filter((row) => row.id !== id);
      qc.setQueryData(["admin-inbox"], remaining);
      setSelectedId((current) => {
        if (current !== id) return current;
        return remaining.filter(isSiteSurveyMessage)[0]?.id ?? null;
      });
      setMobilePane("list");
      return { previous };
    },
    onSuccess: () => {
      toast.success("Request deleted");
      window.setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ["admin-inbox"] });
      }, 400);
    },
    onError: (error: Error, id, context) => {
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (context?.previous) qc.setQueryData(["admin-inbox"], context.previous);
      toast.error(error.message || "Could not delete request");
    },
  });

  const reply = useMutation({
    mutationFn: (payload: { id: string; body: string }) => replyInboxMessageFn({ data: payload }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-inbox"] }),
    onError: (error: Error) => toast.error(error.message),
  });

  const forward = useMutation({
    mutationFn: (payload: { id: string; toEmail: string; note?: string }) =>
      forwardSiteSurveyFn({ data: payload }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-inbox"] }),
    onError: (error: Error) => toast.error(error.message),
  });

  const surveys = useMemo(
    () => (inbox.data ?? []).filter(isSiteSurveyMessage).filter((row) => !hiddenIds.has(row.id)),
    [inbox.data, hiddenIds],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return surveys.filter((row) => {
      const stage = surveyStageOf(row);
      if (stageFilter !== "all" && stage !== stageFilter) return false;
      if (!q) return true;
      return (
        row.from_name.toLowerCase().includes(q) ||
        row.from_email.toLowerCase().includes(q) ||
        row.subject.toLowerCase().includes(q) ||
        (row.meta?.address || "").toLowerCase().includes(q) ||
        (row.meta?.city || "").toLowerCase().includes(q) ||
        (row.meta?.assignee_email || "").toLowerCase().includes(q) ||
        row.body.toLowerCase().includes(q)
      );
    });
  }, [surveys, query, stageFilter]);

  const selected = filtered.find((row) => row.id === selectedId) ?? filtered[0] ?? null;
  const unread = surveys.filter((row) => row.status === "unread").length;
  const openJobs = surveys.filter((row) => {
    const stage = surveyStageOf(row);
    return stage !== "won" && stage !== "lost";
  }).length;

  useEffect(() => {
    if (!selected) {
      setSelectedId(null);
      return;
    }
    if (selectedId !== selected.id) setSelectedId(selected.id);
  }, [selected, selectedId]);

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        title="Site Survey"
        description="Field jobs: pin the site, assign an engineer, schedule the visit, then move to quote."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void inbox.refetch()}
            disabled={inbox.isFetching}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${inbox.isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">{unread} unread</Badge>
        <Badge variant="outline">{openJobs} open jobs</Badge>
        <Badge variant="outline">{surveys.length} total</Badge>
      </div>

      {inbox.isError ? (
        <SectionCard>
          <p className="text-sm text-destructive">{(inbox.error as Error).message}</p>
        </SectionCard>
      ) : surveys.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No site survey requests yet"
          description="Requests from IoT Solutions “Request a site survey” (with address + pin) appear here."
        />
      ) : (
        <div className="grid lg:grid-cols-[22rem_minmax(0,1fr)] gap-4">
          <SectionCard
            className={`p-0 overflow-hidden ${mobilePane === "detail" ? "hidden lg:block" : ""}`}
          >
            <div className="p-3 border-b space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Requests</p>
              </div>
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, address, assignee…"
                className="h-9"
              />
              <Select
                value={stageFilter}
                onValueChange={(v) => setStageFilter(v as "all" | SurveyStage)}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All stages" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All stages</SelectItem>
                  {SURVEY_STAGES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ul className="divide-y max-h-[70vh] overflow-y-auto">
              {filtered.length === 0 ? (
                <li className="px-3 py-8 text-center text-sm text-muted-foreground">
                  No requests match this filter.
                </li>
              ) : (
                filtered.map((row) => {
                  const stage = surveyStageOf(row);
                  return (
                    <li key={row.id} className={selected?.id === row.id ? "bg-muted" : ""}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(row.id);
                          setMobilePane("detail");
                          if (row.status === "unread") {
                            update.mutate({ id: row.id, status: "read" });
                          }
                        }}
                        className="w-full text-left px-3 py-3 hover:bg-muted/60 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`text-sm truncate ${row.status === "unread" ? "font-semibold" : ""}`}
                          >
                            {row.from_name || row.from_email}
                          </p>
                          {row.status === "unread" && (
                            <span className="h-2 w-2 rounded-full bg-orange-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{row.subject}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${stageBadgeClass(stage)}`}
                          >
                            {surveyStageLabel(stage)}
                          </span>
                          {row.meta?.assignee_email ? (
                            <span className="text-[10px] text-muted-foreground truncate max-w-[10rem]">
                              → {row.meta.assignee_email}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          {row.meta?.address || row.meta?.city || "Address in message"}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {inboxSourceLabel(row.source)} · {new Date(row.created_at).toLocaleString()}
                        </p>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </SectionCard>

          <SectionCard className={mobilePane === "list" ? "hidden lg:block" : ""}>
            {selected ? (
              <SurveyDetail
                message={selected}
                busy={
                  update.isPending ||
                  remove.isPending ||
                  reply.isPending ||
                  forward.isPending ||
                  patchSurvey.isPending
                }
                saving={patchSurvey.isPending}
                sending={reply.isPending}
                forwarding={forward.isPending}
                canSend={canSendCustomerEmail}
                showStaffEmail={isSuperAdmin}
                onBack={() => setMobilePane("list")}
                onStatus={(status) => update.mutate({ id: selected.id, status })}
                onDelete={() => {
                  remove.mutate(selected.id);
                  setMobilePane("list");
                }}
                onSaveDispatch={(payload) =>
                  patchSurvey.mutateAsync({ id: selected.id, ...payload, markRead: true })
                }
                onReply={(body) => reply.mutateAsync({ id: selected.id, body })}
                onForward={(toEmail, note) =>
                  forward.mutateAsync({ id: selected.id, toEmail, note })
                }
              />
            ) : (
              <EmptyState icon={ClipboardList} title="Select a survey request" />
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}

function SurveyDetail({
  message,
  busy,
  saving,
  sending,
  forwarding,
  canSend,
  showStaffEmail,
  onBack,
  onStatus,
  onDelete,
  onSaveDispatch,
  onReply,
  onForward,
}: {
  message: InboxMessage;
  busy: boolean;
  saving: boolean;
  sending: boolean;
  forwarding: boolean;
  canSend: boolean;
  showStaffEmail: boolean;
  onBack: () => void;
  onStatus: (status: InboxStatus) => void;
  onDelete: () => void;
  onSaveDispatch: (payload: {
    survey_stage?: SurveyStage;
    assignee_email?: string;
    visit_at?: string;
    internal_notes?: string;
  }) => Promise<unknown>;
  onReply: (body: string) => Promise<{
    ok: true;
    delivered: boolean;
    adminRelay?: boolean;
    composeUrl?: string;
    detail?: string;
  }>;
  onForward: (
    toEmail: string,
    note?: string,
  ) => Promise<{
    ok: true;
    delivered: boolean;
    adminRelay?: boolean;
    composeUrl?: string;
    detail?: string;
  }>;
}) {
  const draft = usePersistedDraft(message.id);
  const stage = surveyStageOf(message);
  const [dispatchStage, setDispatchStage] = useState<SurveyStage>(stage);
  const [assignee, setAssignee] = useState(message.meta?.assignee_email || "");
  const [visitLocal, setVisitLocal] = useState(toLocalInputValue(message.meta?.visit_at));
  const [internalNotes, setInternalNotes] = useState(message.meta?.internal_notes || "");
  const [forwardNote, setForwardNote] = useState("");
  const maps = surveyMapsUrl(message.meta);
  const meta = message.meta;
  const wa = whatsappHref(meta?.phone);

  useEffect(() => {
    setDispatchStage(surveyStageOf(message));
    setAssignee(message.meta?.assignee_email || "");
    setVisitLocal(toLocalInputValue(message.meta?.visit_at));
    setInternalNotes(message.meta?.internal_notes || "");
    setForwardNote("");
  }, [message.id, message.meta, message.status]);

  const explainResult = (
    result: {
      delivered: boolean;
      adminRelay?: boolean;
      composeUrl?: string;
      detail?: string;
    },
    okLabel: string,
  ) => {
    if (result.delivered && !result.adminRelay) {
      toast.success(okLabel);
      return;
    }
    if (result.delivered && result.adminRelay) {
      toast.message(
        "Cloudflare only delivers to your verified Gmail. Copy is in your inbox (Reply-To set) — open Gmail to finish sending.",
        {
          duration: 10_000,
          action: result.composeUrl
            ? {
                label: "Open Gmail",
                onClick: () => window.open(result.composeUrl, "_blank", "noopener,noreferrer"),
              }
            : undefined,
        },
      );
      if (result.composeUrl) window.open(result.composeUrl, "_blank", "noopener,noreferrer");
      return;
    }
    toast.error(result.detail || "Could not auto-send. Open Gmail to deliver.", {
      duration: 10_000,
      action: result.composeUrl
        ? {
            label: "Open Gmail",
            onClick: () => window.open(result.composeUrl, "_blank", "noopener,noreferrer"),
          }
        : undefined,
    });
    if (result.composeUrl) window.open(result.composeUrl, "_blank", "noopener,noreferrer");
  };

  const sendReply = async () => {
    if (!canSend) {
      toast.error("You do not have permission to send customer email. Ask a Super Admin.");
      return;
    }
    const body = draft.value.trim();
    if (!body) {
      toast.error("Write a reply first");
      return;
    }
    try {
      const result = await onReply(body);
      explainResult(result, "Reply delivered from info@smartzone.pk");
      draft.clear();
      if (dispatchStage === "new") {
        setDispatchStage("contacted");
        await onSaveDispatch({ survey_stage: "contacted" });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send reply");
    }
  };

  const sendForward = async () => {
    if (!canSend) {
      toast.error("You do not have permission to send customer email. Ask a Super Admin.");
      return;
    }
    const to = assignee.trim();
    if (!to.includes("@")) {
      toast.error("Enter the assignee email");
      return;
    }
    try {
      const result = await onForward(to, forwardNote.trim() || undefined);
      explainResult(result, `Survey assigned to ${to}`);
      setForwardNote("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not forward");
    }
  };

  const saveDispatch = async () => {
    try {
      await onSaveDispatch({
        survey_stage: dispatchStage,
        assignee_email: assignee.trim(),
        visit_at: fromLocalInputValue(visitLocal),
        internal_notes: internalNotes,
      });
    } catch {
      /* toast from mutation */
    }
  };

  return (
    <div className="space-y-4">
      <Button type="button" variant="ghost" size="sm" className="lg:hidden -ml-2" onClick={onBack}>
        ← Requests
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold leading-tight">{message.subject}</h2>
            <span
              className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${stageBadgeClass(stage)}`}
            >
              {surveyStageLabel(stage)}
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {message.from_name ? `${message.from_name} · ` : ""}
            <a className="underline underline-offset-2" href={`mailto:${message.from_email}`}>
              {message.from_email}
            </a>
            {meta?.phone ? (
              <>
                {" · "}
                <a className="underline underline-offset-2" href={`tel:${meta.phone}`}>
                  {meta.phone}
                </a>
              </>
            ) : null}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {inboxSourceLabel(message.source)} · {new Date(message.created_at).toLocaleString()}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {wa ? (
            <Button asChild size="sm" variant="outline" className="border-emerald-300 text-emerald-800">
              <a href={wa} target="_blank" rel="noreferrer">
                <MessageCircle className="h-3.5 w-3.5 mr-1.5" />
                WhatsApp
              </a>
            </Button>
          ) : null}
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onStatus("unread")}>
            Unread
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onStatus("archived")}>
            Archive
          </Button>
          <DeleteSurveyButton disabled={busy} onConfirm={onDelete} />
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-3 sm:p-4 space-y-3">
        <p className="text-sm font-semibold text-[#0B192C]">Dispatch</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Stage</Label>
            <Select value={dispatchStage} onValueChange={(v) => setDispatchStage(v as SurveyStage)}>
              <SelectTrigger className="mt-1.5 h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SURVEY_STAGES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="visit-at">Visit date / time</Label>
            <Input
              id="visit-at"
              type="datetime-local"
              className="mt-1.5 h-10"
              value={visitLocal}
              onChange={(e) => setVisitLocal(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="assignee">Assigned engineer (email)</Label>
            <Input
              id="assignee"
              type="email"
              className="mt-1.5 h-10"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              placeholder="engineer@company.com"
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="internal-notes">Internal notes</Label>
            <Textarea
              id="internal-notes"
              className="mt-1.5 min-h-20"
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Gate code, contact on site, BOM notes…"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button size="sm" disabled={saving} onClick={() => void saveDispatch()}>
            {saving ? "Saving…" : "Save dispatch"}
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-orange-200 bg-orange-50/70 p-3 sm:p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[#0B192C] flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#FF7A00]" />
            Site location
          </p>
          {maps ? (
            <Button asChild size="sm" variant="outline" className="h-8">
              <a href={maps} target="_blank" rel="noreferrer">
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                Open maps
              </a>
            </Button>
          ) : null}
        </div>
        <p className="text-sm text-[#0B192C]">
          {[meta?.address, meta?.area, meta?.city].filter(Boolean).join(", ") ||
            "See address details in the message body."}
        </p>
        {meta?.property_type ? (
          <p className="text-xs text-muted-foreground">Property: {meta.property_type}</p>
        ) : null}
        {meta?.preferred_window ? (
          <p className="text-xs text-muted-foreground">Preferred visit: {meta.preferred_window}</p>
        ) : null}
        {meta?.visit_at ? (
          <p className="text-xs text-muted-foreground">
            Scheduled: {new Date(meta.visit_at).toLocaleString()}
          </p>
        ) : null}
        {typeof meta?.lat === "number" && typeof meta?.lng === "number" ? (
          <p className="text-[11px] font-mono text-muted-foreground">
            Pin {meta.lat}, {meta.lng}
          </p>
        ) : null}
        {meta?.solution ? (
          <p className="text-xs text-muted-foreground">Solution: {meta.solution}</p>
        ) : null}
        {maps && typeof meta?.lat === "number" && typeof meta?.lng === "number" ? (
          <iframe
            title="Survey map"
            className="mt-2 h-44 w-full rounded-md border border-orange-100 bg-white"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${meta.lng - 0.01}%2C${meta.lat - 0.01}%2C${meta.lng + 0.01}%2C${meta.lat + 0.01}&layer=mapnik&marker=${meta.lat}%2C${meta.lng}`}
          />
        ) : null}
      </div>

      <div className="rounded-lg border border-[#0052B4]/20 bg-[#0052B4]/5 p-3 sm:p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Reply className="h-4 w-4 text-[#0052B4]" />
          <Label className="text-sm font-semibold">Message customer</Label>
        </div>
        {!canSend ? (
          <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
            Customer email send is disabled for your account. Ask a Super Admin to enable Email access
            under Users &amp; Roles.
          </p>
        ) : null}
        <Textarea
          value={draft.value}
          onChange={(e) => draft.update(e.target.value)}
          placeholder="Confirm survey slot, ask for gate access, share engineer ETA…"
          className="min-h-28 bg-white"
          disabled={sending || !canSend}
        />
        <div className="flex justify-end">
          <Button
            size="sm"
            className="bg-[#0052B4] hover:bg-[#003D86]"
            disabled={sending || !canSend || !draft.value.trim()}
            onClick={() => void sendReply()}
          >
            <Send className="h-3.5 w-3.5 mr-1.5" />
            {sending ? "Sending…" : "Send email"}
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 sm:p-4 space-y-3">
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-emerald-700" />
          <Label className="text-sm font-semibold">Assign / mail field engineer</Label>
        </div>
        <p className="text-xs text-muted-foreground">
          Saves the assignee on this job and emails them the site details.
        </p>
        <Input
          type="email"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          placeholder="engineer@company.com"
          className="bg-white h-10"
          disabled={forwarding || !canSend}
        />
        <Textarea
          value={forwardNote}
          onChange={(e) => setForwardNote(e.target.value)}
          placeholder="Optional note for the assignee"
          className="min-h-20 bg-white"
          disabled={forwarding || !canSend}
        />
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="outline"
            className="border-emerald-300"
            disabled={forwarding || !canSend || !assignee.trim()}
            onClick={() => void sendForward()}
          >
            <Send className="h-3.5 w-3.5 mr-1.5" />
            {forwarding ? "Sending…" : "Assign & email"}
          </Button>
        </div>
      </div>

      <pre className="whitespace-pre-wrap text-sm leading-relaxed font-sans bg-muted/40 rounded-lg p-4">
        {readableEmailBody(message.body) || "(empty message)"}
      </pre>

      {(message.replies ?? []).length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Activity
          </p>
          {message.replies?.map((item) => (
            <div key={item.id} className="rounded-lg border bg-sky-50/60 border-sky-100 p-3">
              <p className="text-[11px] text-muted-foreground mb-1">
                {inboxReplyAttribution(item, { showStaffEmail })} ·{" "}
                {new Date(item.sent_at).toLocaleString()}
              </p>
              <p className="text-sm whitespace-pre-wrap">{item.body}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function DeleteSurveyButton({
  disabled,
  onConfirm,
}: {
  disabled?: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" size="sm" variant="destructive" disabled={disabled}>
          <Trash2 className="h-3.5 w-3.5 mr-1.5" />
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this survey request?</AlertDialogTitle>
          <AlertDialogDescription>
            Removes it from Site Survey. The customer is not notified.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={onConfirm}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
