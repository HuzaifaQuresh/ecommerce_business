import { SecurePcbDownload } from "@/components/admin/SecurePcbDownload";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  deleteInboxMessageFn,
  fetchInboxMessages,
  replyInboxMessageFn,
  updateInboxStatus,
  updateSiteSurveyFn,
} from "@/api/inbox";
import {
  inboxReplyAttribution,
  isPcbQuoteMessage,
  surveyStageLabel,
  surveyStageOf,
  type SurveyStage,
  type InboxMessage,
  type InboxStatus,
} from "@/lib/inbox";
import { readableEmailBody } from "@/lib/email-text";
import { usePersistedDraft } from "@/hooks/usePersistedDraft";
import { useAuth } from "@/hooks/useAuth";
import { DashboardPageHeader, EmptyState, SectionCard } from "@/components/site/PageLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { LcscIntegrationCard } from "@/components/admin/LcscIntegrationCard";
import { PcbPricingCard } from "@/components/admin/PcbPricingCard";
import {
  PCB_QUOTE_STAGES,
  parsePcbQuoteBody,
  pcbQuoteWhatsAppText,
  type PcbQuoteView,
} from "@/lib/pcb-quote-view";
import {
  ChevronDown,
  CircuitBoard,
  ExternalLink,
  FileArchive,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Reply,
  Settings2,
  StickyNote,
  Trash2,
} from "lucide-react";

export const Route = createFileRoute("/admin/pcb")({
  component: AdminPcbPage,
});

function AdminPcbPage() {
  return (
    <div className="space-y-6">
      <DashboardPageHeader
        title="PCB quote requests"
        description="Every quote request from the website's PCB quote form, with the customer's files. Reply by email or WhatsApp and track each request."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" asChild>
              <Link to="/admin/pages" search={{ page: "pcb" }}>
                Edit PCB page
              </Link>
            </Button>
            <Button type="button" variant="outline" size="sm" asChild>
              <Link to="/quote" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                Live quote form
              </Link>
            </Button>
          </div>
        }
      />
      <AdminPcbQuotes />
      <details className="group rounded-xl border bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-[#0B192C]">
          <span className="inline-flex items-center gap-2">
            <Settings2 className="h-4 w-4" />
            PCB prices and parts supplier settings
          </span>
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-6 border-t p-4">
          <PcbPricingCard />
          <LcscIntegrationCard />
        </div>
      </details>
    </div>
  );
}

function whatsappHref(phone?: string, text?: string): string | null {
  if (!phone?.trim()) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const normalized = digits.startsWith("92")
    ? digits
    : digits.startsWith("0")
      ? `92${digits.slice(1)}`
      : digits;
  return `https://wa.me/${normalized}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

function AdminPcbQuotes() {
  const { canSendCustomerEmail, isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | InboxStatus>("all");
  const [mobilePane, setMobilePane] = useState<"list" | "detail">("list");
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
  const replyDraft = usePersistedDraft(selectedId ? `pcb-reply:${selectedId}` : "pcb-reply:none");

  const inbox = useQuery({
    queryKey: ["admin-inbox"],
    queryFn: () => fetchInboxMessages({ data: { fresh: Date.now() } }),
    refetchInterval: 20_000,
  });

  const update = useMutation({
    mutationFn: (payload: { id: string; status: InboxStatus }) =>
      updateInboxStatus({ data: payload }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-inbox"] }),
    onError: (error: Error) => {
      if (/message not found/i.test(error.message)) return;
      toast.error(error.message);
    },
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
        return remaining.filter(isPcbQuoteMessage)[0]?.id ?? null;
      });
      setMobilePane("list");
      return { previous };
    },
    onSuccess: () => {
      toast.success("Quote deleted");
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
      toast.error(error.message || "Could not delete quote");
    },
  });

  const reply = useMutation({
    mutationFn: (payload: { id: string; body: string }) => replyInboxMessageFn({ data: payload }),
    onSuccess: () => {
      replyDraft.clear();
      void qc.invalidateQueries({ queryKey: ["admin-inbox"] });
      toast.success("Reply sent");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const track = useMutation({
    mutationFn: (payload: { id: string; survey_stage?: SurveyStage; internal_notes?: string }) =>
      updateSiteSurveyFn({ data: payload }),
    onSuccess: (_r, vars) => {
      void qc.invalidateQueries({ queryKey: ["admin-inbox"] });
      toast.success(vars.internal_notes !== undefined ? "Note saved" : "Progress updated");
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const [noteDraft, setNoteDraft] = useState("");

  const quotes = useMemo(
    () => (inbox.data ?? []).filter(isPcbQuoteMessage).filter((row) => !hiddenIds.has(row.id)),
    [inbox.data, hiddenIds],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return quotes.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.from_name.toLowerCase().includes(q) ||
        row.from_email.toLowerCase().includes(q) ||
        row.subject.toLowerCase().includes(q) ||
        (row.meta?.phone || "").toLowerCase().includes(q) ||
        (row.meta?.solution || "").toLowerCase().includes(q) ||
        row.body.toLowerCase().includes(q)
      );
    });
  }, [quotes, query, statusFilter]);

  const selected = filtered.find((row) => row.id === selectedId) ?? filtered[0] ?? null;
  const unread = quotes.filter((row) => row.status === "unread").length;
  const view: PcbQuoteView | null = useMemo(
    () => (selected ? parsePcbQuoteBody(selected.body) : null),
    [selected],
  );
  const phone = selected?.meta?.phone || view?.phone;
  const service = selected?.meta?.solution || view?.service;
  const wa = selected
    ? whatsappHref(phone, pcbQuoteWhatsAppText(selected.from_name, service))
    : null;
  const savedNote = selected?.meta?.internal_notes ?? "";
  useEffect(() => setNoteDraft(savedNote), [selected?.id, savedNote]);

  useEffect(() => {
    if (!selected) {
      setSelectedId(null);
      return;
    }
    if (selectedId !== selected.id) setSelectedId(selected.id);
  }, [selected, selectedId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{unread} unread</Badge>
          <Badge variant="outline">{quotes.length} total</Badge>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void inbox.refetch()}
          disabled={inbox.isFetching}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${inbox.isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {inbox.isError ? (
        <SectionCard>
          <p className="text-sm text-destructive">{(inbox.error as Error).message}</p>
        </SectionCard>
      ) : quotes.length === 0 ? (
        <EmptyState
          icon={CircuitBoard}
          title="No PCB quotes yet"
          description="One entry per submitted quote on /quote — contact details and downloadable ZIP/BOM/Gerber links."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <SectionCard
            className={`overflow-hidden p-0 ${mobilePane === "detail" ? "hidden lg:block" : ""}`}
          >
            <div className="space-y-2 border-b p-3">
              <p className="text-sm font-semibold">Requests</p>
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, service, phone…"
                className="h-9"
              />
              <div className="flex flex-wrap gap-1.5">
                {(["all", "unread", "read", "archived"] as const).map((value) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    variant={statusFilter === value ? "default" : "outline"}
                    className="h-8 capitalize"
                    onClick={() => setStatusFilter(value)}
                  >
                    {value}
                  </Button>
                ))}
              </div>
            </div>
            <ul className="max-h-[70vh] divide-y overflow-y-auto">
              {filtered.length === 0 ? (
                <li className="px-3 py-8 text-center text-sm text-muted-foreground">
                  No quotes match this filter.
                </li>
              ) : (
                filtered.map((row) => (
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
                      className="w-full px-3 py-3 text-left transition-colors hover:bg-muted/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-sm ${row.status === "unread" ? "font-semibold" : ""}`}
                        >
                          {row.from_name || row.from_email}
                        </p>
                        {row.status === "unread" ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF7A00]" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {row.meta?.solution || row.subject.replace(/^PCB quote\s*[—-]\s*/i, "")}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-muted-foreground">
                          {new Date(row.created_at).toLocaleString()}
                        </span>
                        <span className="rounded border bg-white px-1.5 text-[10px] font-semibold text-slate-600">
                          {stageLabel(surveyStageOf(row))}
                        </span>
                        {(() => {
                          const n = parsePcbQuoteBody(row.body).files.length;
                          return n ? (
                            <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 text-[10px] font-semibold text-[#0052B4]">
                              <FileArchive className="h-3 w-3" /> {n} file{n > 1 ? "s" : ""}
                            </span>
                          ) : null;
                        })()}
                      </div>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </SectionCard>

          <SectionCard className={`space-y-4 ${mobilePane === "list" ? "hidden lg:block" : ""}`}>
            {!selected ? (
              <p className="text-sm text-muted-foreground">Select a quote to view details.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="mb-2 -ml-2 lg:hidden"
                      onClick={() => setMobilePane("list")}
                    >
                      ← Back to list
                    </Button>
                    <h2 className="text-lg font-semibold text-[#0B192C]">
                      {service || selected.subject}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {selected.from_name} · {new Date(selected.created_at).toLocaleString()}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label
                        className="text-xs font-semibold text-muted-foreground"
                        htmlFor="pcb-stage"
                      >
                        Progress
                      </label>
                      <select
                        id="pcb-stage"
                        className="h-9 rounded-md border bg-white px-2 text-sm"
                        value={surveyStageOf(selected)}
                        disabled={track.isPending}
                        onChange={(e) =>
                          track.mutate({
                            id: selected.id,
                            survey_stage: e.target.value as SurveyStage,
                          })
                        }
                      >
                        {stageOptions(surveyStageOf(selected)).map((st) => (
                          <option key={st.value} value={st.value}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                      {selected.status === "archived" ? (
                        <Badge variant="outline">Archived</Badge>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {wa ? (
                      <Button type="button" size="sm" variant="outline" asChild>
                        <a href={wa} target="_blank" rel="noopener noreferrer">
                          <MessageCircle className="mr-1.5 h-4 w-4" />
                          WhatsApp
                        </a>
                      </Button>
                    ) : null}
                    {selected.status !== "archived" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => update.mutate({ id: selected.id, status: "archived" })}
                      >
                        Archive
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => update.mutate({ id: selected.id, status: "read" })}
                      >
                        Unarchive
                      </Button>
                    )}
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button type="button" size="sm" variant="destructive">
                          <Trash2 className="mr-1.5 h-4 w-4" />
                          Delete
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this PCB quote?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This removes the request from the admin queue. The uploaded file in
                            storage is not deleted automatically.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => remove.mutate(selected.id)}>
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>

                {view ? <QuoteDetails row={selected} view={view} phone={phone} /> : null}

                <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
                    <StickyNote className="h-4 w-4" />
                    Private note (only staff can see this)
                  </p>
                  <Textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="e.g. Sent price on WhatsApp, waiting for payment"
                    className="min-h-20 bg-white"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={track.isPending || noteDraft.trim() === savedNote.trim()}
                    onClick={() => track.mutate({ id: selected.id, internal_notes: noteDraft })}
                  >
                    Save note
                  </Button>
                </div>

                {(selected.replies?.length ?? 0) > 0 ? (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Replies
                    </p>
                    {selected.replies?.map((item) => (
                      <div key={item.id} className="rounded-xl border px-4 py-3">
                        <p className="text-xs text-muted-foreground">
                          {inboxReplyAttribution(item, { showStaffEmail: isSuperAdmin })} ·{" "}
                          {new Date(item.sent_at).toLocaleString()}
                        </p>
                        <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm">
                          {readableEmailBody(item.body)}
                        </pre>
                      </div>
                    ))}
                  </div>
                ) : null}

                {canSendCustomerEmail ? (
                  <div className="space-y-2 border-t pt-4">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      <Reply className="h-4 w-4" />
                      Reply to customer
                    </p>
                    <Textarea
                      value={replyDraft.value}
                      onChange={(e) => replyDraft.update(e.target.value)}
                      placeholder="Write a reply…"
                      className="min-h-28"
                    />
                    <Button
                      type="button"
                      disabled={reply.isPending || !replyDraft.value.trim()}
                      onClick={() =>
                        reply.mutate({ id: selected.id, body: replyDraft.value.trim() })
                      }
                    >
                      Send reply
                    </Button>
                  </div>
                ) : (
                  <p className="border-t pt-4 text-sm text-muted-foreground">
                    Your account cannot send customer email. Ask a super admin to enable access.
                  </p>
                )}
              </>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}

function stageLabel(stage: SurveyStage): string {
  return PCB_QUOTE_STAGES.find((st) => st.value === stage)?.label ?? surveyStageLabel(stage);
}

/** PCB stages, plus the current one if it came from somewhere else (e.g. an old site-survey stage). */
function stageOptions(current: SurveyStage): { value: SurveyStage; label: string }[] {
  const list: { value: SurveyStage; label: string }[] = PCB_QUOTE_STAGES.map((st) => ({
    value: st.value,
    label: st.label,
  }));
  if (!list.some((st) => st.value === current)) {
    list.push({ value: current, label: surveyStageLabel(current) });
  }
  return list;
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <dt className="w-32 shrink-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:pt-0.5">
        {label}
      </dt>
      <dd className="min-w-0 break-words text-sm text-[#0B192C]">{children}</dd>
    </div>
  );
}

function QuoteDetails({
  row,
  view,
  phone,
}: {
  row: InboxMessage;
  view: PcbQuoteView;
  phone?: string;
}) {
  const city = row.meta?.city || view.city;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Customer
          </p>
          <ul className="space-y-2 text-sm">
            <li className="font-semibold text-[#0B192C]">{row.from_name || "—"}</li>
            {phone ? (
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <a
                  className="text-[#0052B4] hover:underline"
                  href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                >
                  {phone}
                </a>
              </li>
            ) : null}
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <a
                className="break-all text-[#0052B4] hover:underline"
                href={`mailto:${row.from_email}`}
              >
                {row.from_email}
              </a>
            </li>
            {city ? (
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                {city}
              </li>
            ) : null}
          </ul>
        </div>
        <div className="rounded-xl border p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Request
          </p>
          <dl className="space-y-2">
            <DetailRow label="Service">{row.meta?.solution || view.service || "—"}</DetailRow>
            {view.quantity ? <DetailRow label="Quantity">{view.quantity}</DetailRow> : null}
            {view.budget ? <DetailRow label="Price / budget">{view.budget}</DetailRow> : null}
          </dl>
        </div>
      </div>

      {view.files.length ? (
        <div className="rounded-xl border-2 border-[#0052B4]/25 bg-[#F5FAFF] p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#0052B4]">
            Customer files ({view.files.length}) · download links work for 10 minutes
          </p>
          <ul className="space-y-3">
            {view.files.map((file) => (
              <li
                key={file.ref}
                className="flex flex-col gap-3 rounded-lg border bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0052B4] text-white">
                    <FileArchive className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#0B192C]">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {file.label === "File" ? "Attached file" : `${file.label} file`}
                      {file.size ? ` · ${file.size}` : ""}
                    </p>
                  </div>
                </div>
                <SecurePcbDownload fileRef={file.ref} fileName={file.name} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
          No files attached to this request.
        </p>
      )}

      {view.specs.length ? (
        <div className="rounded-xl border bg-slate-50 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Specifications
          </p>
          <dl className="space-y-2">
            {view.specs.map((spec, idx) => (
              <DetailRow key={`${spec.label}-${idx}`} label={spec.label}>
                {spec.value}
              </DetailRow>
            ))}
          </dl>
        </div>
      ) : null}

      {view.notes ? (
        <div className="rounded-xl border p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Customer's message
          </p>
          <p className="whitespace-pre-wrap break-words text-sm text-[#0B192C]">{view.notes}</p>
        </div>
      ) : null}
    </div>
  );
}
