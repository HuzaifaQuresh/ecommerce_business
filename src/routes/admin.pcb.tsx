import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  deleteInboxMessageFn,
  fetchInboxMessages,
  replyInboxMessageFn,
  updateInboxStatus,
} from "@/api/inbox";
import {
  inboxReplyAttribution,
  isPcbQuoteMessage,
  pcbAttachmentFromBody,
  surveyStageLabel,
  surveyStageOf,
  type InboxMessage,
  type InboxStatus,
} from "@/lib/inbox";
import { readableEmailBody } from "@/lib/email-text";
import { usePersistedDraft } from "@/hooks/usePersistedDraft";
import { useAuth } from "@/hooks/useAuth";
import { PcbPageEditor } from "@/components/admin/PcbPageEditor";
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
import {
  CircuitBoard,
  ExternalLink,
  FileArchive,
  MessageCircle,
  RefreshCw,
  Reply,
  Trash2,
  Download,
  Copy,
  Check,
} from "lucide-react";

export const Route = createFileRoute("/admin/pcb")({
  component: AdminPcbPage,
});

type PcbAdminTab = "page" | "quotes";

function AdminPcbPage() {
  const [tab, setTab] = useState<PcbAdminTab>("page");

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        title="PCB page"
        description="Edit storefront /pcb content (images, copy, flow) and review customer quote uploads."
        actions={
          <Button type="button" variant="outline" size="sm" asChild>
            <Link to="/pcb" target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              Live PCB page
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={tab === "page" ? "default" : "outline"}
          onClick={() => setTab("page")}
        >
          Page content & images
        </Button>
        <Button
          type="button"
          size="sm"
          variant={tab === "quotes" ? "default" : "outline"}
          onClick={() => setTab("quotes")}
        >
          Quote requests (ZIP / files)
        </Button>
      </div>

      {tab === "page" ? <PcbPageEditor /> : <AdminPcbQuotes />}
    </div>
  );
}

function whatsappHref(phone?: string): string | null {
  if (!phone?.trim()) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const normalized = digits.startsWith("92")
    ? digits
    : digits.startsWith("0")
      ? `92${digits.slice(1)}`
      : digits;
  return `https://wa.me/${normalized}`;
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
    mutationFn: (payload: { id: string; status: InboxStatus }) => updateInboxStatus({ data: payload }),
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
  const attachment = selected ? pcbAttachmentFromBody(selected.body) : null;
  const wa = selected ? whatsappHref(selected.meta?.phone) : null;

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
          description="When customers submit the quote form on /pcb (with optional ZIP/RAR), requests appear here."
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
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{row.subject}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-muted-foreground">
                          {new Date(row.created_at).toLocaleString()}
                        </span>
                        {pcbAttachmentFromBody(row.body) ? (
                          <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.2 text-[10px] font-semibold text-[#0052B4]">
                            <FileArchive className="h-3 w-3" /> ZIP Attached
                          </span>
                        ) : null}
                      </div>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </SectionCard>

          <SectionCard
            className={`space-y-4 ${mobilePane === "list" ? "hidden lg:block" : ""}`}
          >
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
                    <h2 className="text-lg font-semibold text-[#0B192C]">{selected.subject}</h2>
                    <p className="text-sm text-muted-foreground">
                      {selected.from_name} · {selected.from_email}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge variant="outline">{selected.status}</Badge>
                      <Badge variant="secondary">
                        {surveyStageLabel(surveyStageOf(selected))}
                      </Badge>
                      {selected.meta?.solution ? (
                        <Badge variant="outline">{selected.meta.solution}</Badge>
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

                {selected.meta?.phone ? (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Phone:</span> {selected.meta.phone}
                  </p>
                ) : null}

                {attachment ? (
                  <div className="rounded-2xl border-2 border-[#0052B4]/30 bg-gradient-to-br from-[#F5FAFF] via-white to-[#EBF4FE] p-4 sm:p-5 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0052B4] text-white shadow-md">
                          <FileArchive className="h-6 w-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#0B192C] text-sm sm:text-base truncate">
                              {attachment.fileName || "Gerber Archive (.ZIP / .RAR)"}
                            </span>
                            {attachment.size ? (
                              <Badge variant="secondary" className="bg-white border text-[11px] font-semibold text-slate-700">
                                {attachment.size}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground max-w-sm sm:max-w-md">
                            {attachment.url}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          asChild
                          size="sm"
                          className="min-h-[40px] bg-[#0052B4] hover:bg-[#003E8A] text-white font-bold px-4 shadow-sm"
                        >
                          <a
                            href={attachment.downloadUrl}
                            download={attachment.fileName || "gerbers.zip"}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Download className="mr-2 h-4 w-4" />
                            Download ZIP
                          </a>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-[40px] bg-white border-slate-200"
                          title="Copy download link"
                          onClick={() => {
                            void navigator.clipboard.writeText(attachment.downloadUrl);
                            toast.success("Download URL copied to clipboard");
                          }}
                        >
                          <Copy className="h-4 w-4 text-slate-600" />
                        </Button>

                        <Button
                          asChild
                          variant="ghost"
                          size="sm"
                          className="min-h-[40px] text-slate-500 hover:text-slate-800"
                          title="Open link in browser"
                        >
                          <a
                            href={attachment.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="rounded-xl border bg-slate-50 p-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Project details
                  </p>
                  <pre className="whitespace-pre-wrap break-words font-sans text-sm text-[#0B192C]">
                    {readableEmailBody(selected.body)}
                  </pre>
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
