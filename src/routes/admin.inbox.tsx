import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  deleteInboxMessageFn,
  fetchInboxMessages,
  fetchOutboundMailHealth,
  replyInboxMessageFn,
  updateInboxStatus,
} from "@/api/inbox";
import {
  groupInboxThreads,
  inboxReplyAttribution,
  inboxSourceLabel,
  isPcbQuoteMessage,
  pcbAttachmentFromBody,
  type InboxMessage,
  type InboxStatus,
  type InboxThread,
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
import { AlertTriangle, Inbox, Mail, RefreshCw, Reply, Send, Trash2, FileArchive, Download, Copy, ExternalLink } from "lucide-react";
import { buildGmailComposeUrl } from "@/lib/gmail-compose";

export const Route = createFileRoute("/admin/inbox")({
  component: AdminInbox,
});

function AdminInbox() {
  const { canSendCustomerEmail, isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [mobilePane, setMobilePane] = useState<"list" | "detail">("list");
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());

  const inbox = useQuery({
    queryKey: ["admin-inbox"],
    queryFn: () => fetchInboxMessages({ data: { fresh: Date.now() } }),
    refetchInterval: 20_000,
  });

  const mailHealth = useQuery({
    queryKey: ["admin-mail-health"],
    queryFn: () => fetchOutboundMailHealth(),
    staleTime: 60_000,
  });

  const update = useMutation({
    mutationFn: (payload: { id: string; status: InboxStatus }) => updateInboxStatus({ data: payload }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-inbox"] });
    },
    onError: (error: Error) => {
      if (/message not found/i.test(error.message)) return;
      toast.error(error.message);
    },
  });

  const remove = useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) {
        await deleteInboxMessageFn({ data: { id } });
      }
      return ids;
    },
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: ["admin-inbox"] });
      const idSet = new Set(ids);
      setHiddenIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.add(id);
        return next;
      });
      const previous = qc.getQueryData<InboxMessage[]>(["admin-inbox"]);
      const remaining = (previous ?? []).filter((row) => !idSet.has(row.id));
      qc.setQueryData(["admin-inbox"], remaining);
      setSelectedKey((current) => {
        const stillOpen = groupInboxThreads(remaining).some((thread) => thread.key === current);
        if (current && stillOpen) return current;
        return groupInboxThreads(remaining)[0]?.key ?? null;
      });
      if (ids.length > 1) setMobilePane("list");
      return { previous };
    },
    onSuccess: (_result, ids) => {
      toast.success(ids.length > 1 ? "Conversation deleted" : "Message deleted");
      window.setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ["admin-inbox"] });
      }, 400);
    },
    onError: (error: Error, ids, context) => {
      setHiddenIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.delete(id);
        return next;
      });
      if (context?.previous) qc.setQueryData(["admin-inbox"], context.previous);
      toast.error(error.message || "Could not delete message");
    },
  });

  const reply = useMutation({
    mutationFn: (payload: { id: string; body: string }) => replyInboxMessageFn({ data: payload }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-inbox"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const messages = useMemo(
    () =>
      (inbox.data ?? []).filter(
        (row) => !hiddenIds.has(row.id) && !isPcbQuoteMessage(row),
      ),
    [inbox.data, hiddenIds],
  );
  const threads = useMemo(() => {
    const grouped = groupInboxThreads(messages);
    const q = query.trim().toLowerCase();
    if (!q) return grouped;
    return grouped.filter((thread) =>
      thread.messages.some((row) =>
        [row.subject, row.from_email, row.from_name, readableEmailBody(row.body), row.source]
          .join(" ")
          .toLowerCase()
          .includes(q),
      ),
    );
  }, [messages, query]);

  useEffect(() => {
    if (selectedKey && threads.some((thread) => thread.key === selectedKey)) return;
    setSelectedKey(threads[0]?.key ?? null);
  }, [threads, selectedKey]);

  const selected = threads.find((thread) => thread.key === selectedKey) ?? null;
  const unread = messages.filter((row) => row.status === "unread").length;

  const openThread = (thread: InboxThread) => {
    setSelectedKey(thread.key);
    setMobilePane("detail");
    for (const row of thread.messages) {
      if (row.status === "unread") update.mutate({ id: row.id, status: "read" });
    }
  };

  return (
    <div>
      <DashboardPageHeader
        title="Inbox"
        description="info@smartzone.pk, contact form, and IoT consultation requests."
        actions={
          <Button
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

      {mailHealth.data && !mailHealth.data.customerDirectSend ? (
        <SectionCard className="mb-4 border-amber-200 bg-amber-50/80">
          <div className="flex gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-amber-950">Customer email delivery is not live</p>
              <p className="text-amber-900/90 leading-relaxed">{mailHealth.data.hint}</p>
              <p className="text-amber-900/80 text-xs leading-relaxed">
                Run{" "}
                <code className="rounded bg-white/80 px-1 py-0.5 text-[11px]">
                  npx wrangler secret put RESEND_API_KEY
                </code>{" "}
                for worker <code className="rounded bg-white/80 px-1 py-0.5 text-[11px]">ecommerce-business</code>
                , verify <code className="rounded bg-white/80 px-1 py-0.5 text-[11px]">smartzone.pk</code> on
                resend.com, then redeploy. Until then, replies only reach{" "}
                {mailHealth.data.adminNotifyTarget} (Gmail relay / compose).
              </p>
            </div>
          </div>
        </SectionCard>
      ) : null}

      {inbox.isError ? (
        <SectionCard>
          <p className="text-sm text-destructive">{(inbox.error as Error).message}</p>
        </SectionCard>
      ) : threads.length === 0 && !query ? (
        <EmptyState
          icon={Inbox}
          title="Inbox is empty"
          description="New mail to info@smartzone.pk, contact form, and IoT leads appear here. Tip: Cloudflare blocks mail sent FROM your verified Gmail TO info@ (loop protection) — test from another address."
        />
      ) : (
        <div className="grid lg:grid-cols-[22rem_minmax(0,1fr)] gap-4">
          <SectionCard
            className={`p-0 overflow-hidden ${mobilePane === "detail" ? "hidden lg:block" : ""}`}
          >
            <div className="p-3 border-b space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Messages</p>
                <Badge variant="secondary">{unread} unread</Badge>
              </div>
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search sender or subject"
                className="h-9"
              />
            </div>
            <ul className="divide-y max-h-[70vh] overflow-y-auto">
              {threads.map((thread) => (
                <li key={thread.key} className={selected?.key === thread.key ? "bg-muted" : ""}>
                  <div className="flex items-stretch">
                    <button
                      type="button"
                      onClick={() => openThread(thread)}
                      className="min-w-0 flex-1 text-left px-3 py-3 hover:bg-muted/60 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-sm truncate ${thread.unread ? "font-semibold" : ""}`}>
                          {thread.name}
                        </p>
                        {thread.unread > 0 && (
                          <span className="h-2 w-2 rounded-full bg-sky-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">{thread.subject}</p>
                      {thread.messages.some((m) => Boolean(pcbAttachmentFromBody(m.body))) ? (
                        <span className="mt-1 inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0052B4]">
                          <FileArchive className="h-3 w-3" /> ZIP Attached
                        </span>
                      ) : null}
                      <p className="text-[11px] text-muted-foreground mt-1">
                        {thread.email}
                        {thread.messages.length > 1 ? ` · ${thread.messages.length} messages` : ""}
                        {" · "}
                        {new Date(thread.latestAt).toLocaleString()}
                        {thread.replyCount ? ` · ${thread.replyCount} sent` : ""}
                      </p>
                    </button>
                    <div className="flex flex-col justify-center gap-1 pr-2 py-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 px-2"
                        onClick={() => openThread(thread)}
                      >
                        <Reply className="h-3.5 w-3.5" />
                        <span className="sr-only">Reply</span>
                      </Button>
                      <DeleteMessageButton
                        count={thread.messages.length}
                        disabled={remove.isPending}
                        onConfirm={() => remove.mutate(thread.messages.map((row) => row.id))}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard className={mobilePane === "list" ? "hidden lg:block" : ""}>
            {selected ? (
              <ThreadDetail
                key={selected.key}
                thread={selected}
                busy={update.isPending || remove.isPending || reply.isPending}
                sending={reply.isPending}
                canSend={canSendCustomerEmail}
                showStaffEmail={isSuperAdmin}
                onBack={() => setMobilePane("list")}
                onStatus={(status) => {
                  for (const row of selected.messages) update.mutate({ id: row.id, status });
                }}
                onDeleteMessage={(id) => remove.mutate([id])}
                onDeleteThread={() => {
                  remove.mutate(selected.messages.map((row) => row.id));
                  setMobilePane("list");
                }}
                onReply={(body) => {
                  const target =
                    [...selected.messages].reverse().find((row) => row.from_email.includes("@")) ??
                    selected.messages[selected.messages.length - 1];
                  return reply.mutateAsync({ id: target.id, body });
                }}
              />
            ) : (
              <EmptyState icon={Mail} title="Select a message" />
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}

function DeleteMessageButton({
  disabled,
  onConfirm,
  label = false,
  count = 1,
}: {
  disabled?: boolean;
  onConfirm: () => void;
  label?: boolean;
  count?: number;
}) {
  const conversation = count > 1;
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={disabled}
          className={label ? "" : "h-8 px-2"}
        >
          <Trash2 className={`h-3.5 w-3.5 ${label ? "mr-1.5" : ""}`} />
          {label ? (conversation ? "Delete conversation" : "Delete") : <span className="sr-only">Delete</span>}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {conversation ? "Delete this conversation?" : "Delete this message?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {conversation
              ? `This removes all ${count} messages with this person from the SmartZone inbox. The customer will not be notified.`
              : "This removes it from the SmartZone inbox. The customer will not be notified."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={() => onConfirm()}
          >
            {conversation ? "Delete conversation" : "Delete message"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function threadEvents(thread: InboxThread, showStaffEmail: boolean) {
  const events: Array<
    | { kind: "in"; at: string; id: string; message: InboxMessage }
    | {
        kind: "out";
        at: string;
        id: string;
        from: string;
        attribution: string;
        body: string;
      }
  > = [];
  for (const message of thread.messages) {
    events.push({ kind: "in", at: message.created_at, id: `in:${message.id}`, message });
    for (const reply of message.replies ?? []) {
      events.push({
        kind: "out",
        at: reply.sent_at,
        id: `out:${reply.id}`,
        from: reply.from_email,
        attribution: inboxReplyAttribution(reply, { showStaffEmail }),
        body: reply.body,
      });
    }
  }
  events.sort((a, b) => b.at.localeCompare(a.at));
  return events;
}

function ThreadDetail({
  thread,
  busy,
  sending,
  canSend,
  showStaffEmail,
  onBack,
  onStatus,
  onDeleteMessage,
  onDeleteThread,
  onReply,
}: {
  thread: InboxThread;
  busy: boolean;
  sending: boolean;
  canSend: boolean;
  showStaffEmail: boolean;
  onBack: () => void;
  onStatus: (status: InboxStatus) => void;
  onDeleteMessage: (id: string) => void;
  onDeleteThread: () => void;
  onReply: (body: string) => Promise<{
    ok: true;
    delivered: boolean;
    adminRelay?: boolean;
    composeUrl?: string;
    detail?: string;
  }>;
}) {
  const draft = usePersistedDraft(thread.key);
  const events = threadEvents(thread, showStaffEmail);
  const replyTarget =
    [...thread.messages].reverse().find((row) => row.from_email.includes("@")) ??
    thread.messages[thread.messages.length - 1];

  const send = async () => {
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
      draft.clear();

      if (result.delivered && !result.adminRelay) {
        toast.success("Reply emailed to the customer from info@smartzone.pk");
        return;
      }

      const composeUrl =
        result.composeUrl ||
        buildGmailComposeUrl({
          toEmail: replyTarget.from_email,
          subject: replyTarget.subject,
          body,
        });

      if (result.delivered && result.adminRelay) {
        toast.message("Reply saved. A copy is in your Gmail — open compose to finish delivery to the customer.", {
          duration: 12_000,
          action: {
            label: "Open Gmail",
            onClick: () => window.open(composeUrl, "_blank", "noopener,noreferrer"),
          },
        });
        window.open(composeUrl, "_blank", "noopener,noreferrer");
        return;
      }

      toast.message("Reply saved in Inbox. Open Gmail to deliver it to the customer.", {
        duration: 12_000,
        action: {
          label: "Open Gmail",
          onClick: () => window.open(composeUrl, "_blank", "noopener,noreferrer"),
        },
      });
      window.open(composeUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Could not send reply";
      const composeUrl = buildGmailComposeUrl({
        toEmail: replyTarget.from_email,
        subject: replyTarget.subject,
        body,
      });
      toast.error(detail, {
        duration: 12_000,
        action: {
          label: "Open Gmail",
          onClick: () => window.open(composeUrl, "_blank", "noopener,noreferrer"),
        },
      });
      window.open(composeUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="space-y-4">
      <Button type="button" variant="ghost" size="sm" className="lg:hidden -ml-2" onClick={onBack}>
        ← Messages
      </Button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold leading-tight">{thread.name}</h2>
          <p className="text-sm text-muted-foreground mt-1">
            <a className="underline underline-offset-2" href={`mailto:${thread.email}`}>
              {thread.email}
            </a>
            {thread.messages.length > 1 ? ` · ${thread.messages.length} messages` : ""}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Latest: {thread.subject} · {new Date(thread.latestAt).toLocaleString()}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onStatus("unread")}>
            Unread
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onStatus("archived")}>
            Archive
          </Button>
          <DeleteMessageButton
            count={thread.messages.length}
            disabled={busy}
            onConfirm={onDeleteThread}
            label
          />
        </div>
      </div>

      <div className="rounded-lg border border-[#0052B4]/20 bg-[#0052B4]/5 p-3 sm:p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Reply className="h-4 w-4 text-[#0052B4]" />
          <Label className="text-sm font-semibold">Reply to {thread.email}</Label>
        </div>
        {!canSend ? (
          <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
            Customer email send is disabled for your account. Ask a Super Admin to enable{" "}
            <span className="font-medium">Email access</span> under Users &amp; Roles.
          </p>
        ) : null}
        <Textarea
          value={draft.value}
          onChange={(e) => draft.update(e.target.value)}
          placeholder="Write your reply and click Send…"
          className="min-h-28 bg-white"
          disabled={sending || !canSend}
        />
        <div className="flex justify-end">
          <Button
            size="sm"
            className="bg-[#0052B4] hover:bg-[#003D86]"
            disabled={sending || !canSend || !draft.value.trim()}
            onClick={send}
          >
            <Send className="h-3.5 w-3.5 mr-1.5" />
            {sending ? "Sending…" : "Send reply"}
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {events.map((event) =>
          event.kind === "in" ? (
            <article key={event.id} className="rounded-lg border bg-muted/40 p-4">
              <div className="mb-2 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-tight">{event.message.subject}</p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {event.message.from_name || event.message.from_email} ·{" "}
                    {inboxSourceLabel(event.message.source)} · {new Date(event.at).toLocaleString()}
                  </p>
                </div>
                <DeleteMessageButton
                  disabled={busy}
                  onConfirm={() => onDeleteMessage(event.message.id)}
                />
              </div>
              {(() => {
                const attachment = pcbAttachmentFromBody(event.message.body);
                if (!attachment) return null;
                return (
                  <div className="mb-3 rounded-xl border border-blue-200 bg-[#F5FAFF] p-3 sm:p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0052B4] text-white shadow-xs">
                          <FileArchive className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-[#0B192C] truncate">
                              {attachment.fileName || "Customer Attachment (.ZIP)"}
                            </span>
                            {attachment.size ? (
                              <Badge variant="secondary" className="text-[10px] bg-white border">
                                {attachment.size}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5 max-w-sm">
                            {attachment.url}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          asChild
                          size="sm"
                          className="bg-[#0052B4] hover:bg-[#003D86] text-white font-semibold shadow-xs"
                        >
                          <a
                            href={attachment.downloadUrl}
                            download={attachment.fileName || "attachment.zip"}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Download className="mr-1.5 h-3.5 w-3.5" />
                            Download ZIP
                          </a>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="bg-white border-slate-200"
                          title="Copy download link"
                          onClick={() => {
                            void navigator.clipboard.writeText(attachment.downloadUrl);
                            toast.success("Download link copied");
                          }}
                        >
                          <Copy className="h-3.5 w-3.5 text-slate-600" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })()}
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {readableEmailBody(event.message.body) || "(empty message)"}
              </p>
            </article>
          ) : (
            <article key={event.id} className="rounded-lg border border-sky-100 bg-sky-50/70 p-4">
              <p className="text-[11px] text-muted-foreground mb-2">
                {event.attribution} · {new Date(event.at).toLocaleString()}
              </p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{event.body}</p>
            </article>
          ),
        )}
      </div>
    </div>
  );
}
