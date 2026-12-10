"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  AlertTriangle,
  Archive,
  CheckCheck,
  CornerDownRight,
  Inbox,
  Mail,
  MailOpen,
  Reply,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { formatDateTime, initials, relativeDate } from "@/lib/admin/format";
import type { AdminMessage, AdminView, MessageStatus } from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import {
  Button,
  EmptyState,
  FilterCard,
  Input,
  Label,
  Modal,
  PageHeader,
  Pill,
  Select,
  Tooltip,
} from "./ui";
import { useLiveNow } from "./useLiveNow";

export default function MessagesView({ data }: { data: AdminView }) {
  const router = useRouter();
  const toast = useAdminToast();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | MessageStatus>("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [deleteCandidate, setDeleteCandidate] = useState<AdminMessage | null>(null);
  const [updating, startUpdating] = useTransition();
  const liveNow = useLiveNow(30_000);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const statusParam = params.get("status");
    const messageParam = params.get("message");
    queueMicrotask(() => {
      if (
        statusParam === "unread" ||
        statusParam === "read" ||
        statusParam === "archived"
      ) {
        setFilter(statusParam);
      }
      if (messageParam && data.messages.some((m) => m.id === messageParam)) {
        setSelectedId(messageParam);
      }
    });
  }, [data.messages]);

  const messages = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.messages
      .filter((message) => filter === "all" || message.status === filter)
      .filter((message) =>
        needle
          ? `${message.name} ${message.email} ${message.subject} ${message.body} ${message.context ?? ""}`
            .toLowerCase()
            .includes(needle)
          : true,
      )
      .sort((a, b) => {
        const diff = a.createdAt.localeCompare(b.createdAt);
        return sortAsc ? diff : -diff;
      });
  }, [data.messages, query, filter, sortAsc]);

  const selected = data.messages.find((message) => message.id === selectedId) ?? null;
  const unread = data.messages.filter((message) => message.status === "unread").length;

  function mutate(
    id: string,
    payload: {
      status?: MessageStatus;
      delete?: boolean;
      replyBody?: string;
      silent?: boolean;
    },
  ) {
    startUpdating(async () => {
      const response = await fetch(`/api/admin/messages/${id}`, {
        method: payload.delete ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: payload.delete
          ? undefined
          : JSON.stringify({ status: payload.status, replyBody: payload.replyBody }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(body?.error ?? "Could not update the message.");
        return;
      }
      if (payload.delete) {
        setDeleteCandidate(null);
        setSelectedId(null);
        toast.success("Message deleted permanently.");
      } else if (payload.replyBody) {
        setReplyText("");
        toast.success("Reply sent and recorded in conversation thread.");
      } else if (payload.status && !payload.silent) {
        toast.success(`Message marked as ${payload.status}.`);
      }
      router.refresh();
    });
  }

  function openMessage(message: AdminMessage) {
    setSelectedId(message.id);
    setReplyText("");
    if (message.status === "unread") {
      mutate(message.id, { status: "read", silent: true });
    }
  }

  function closeMessage() {
    setSelectedId(null);
    setReplyText("");
  }

  function markAllAsRead() {
    if (unread === 0) return;
    startUpdating(async () => {
      const response = await fetch("/api/admin/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(body?.error ?? "Could not mark all messages as read.");
        return;
      }
      toast.success("All unread messages marked as read.");
      router.refresh();
    });
  }

  function handleSendReply() {
    if (!selected || !replyText.trim()) return;
    mutate(selected.id, { replyBody: replyText.trim() });
  }

  return (
    <>
      <PageHeader
        title="Contact messages"
        description="Manage incoming customer communications, enquiries, and respond directly."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 text-sm text-outline">
              <Mail size={16} className="text-primary" />
              <span className="font-medium text-on-surface">
                {unread} unread {unread === 1 ? "enquiry" : "enquiries"}
              </span>
            </span>
            {unread > 0 ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={updating}
                onClick={markAllAsRead}
                className="cursor-pointer"
              >
                <CheckCheck size={15} />
                Mark all as read
              </Button>
            ) : null}
          </div>
        }
      />

      <FilterCard
        title="Filters"
        subtitle="Refine inbox results"
        sortAsc={sortAsc}
        onToggleSort={() => setSortAsc(!sortAsc)}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-outline" />
              <Input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by sender, email, subject, or content..."
                className="pl-9"
              />
            </div>
          </div>

          <div>
            <Select
              value={filter}
              onChange={(e) => setFilter(e.target.value as "all" | MessageStatus)}
            >
              <option value="all">All statuses</option>
              <option value="unread">Unread</option>
              <option value="read">Read</option>
              <option value="archived">Archived</option>
            </Select>
          </div>
        </div>
      </FilterCard>

      {/* Main Inbox split grid matching UI tone */}
      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        {/* Messages List Card */}
        <div className="overflow-hidden rounded-lg border border-outline-variant/70 bg-surface-container-lowest shadow-[0_1px_2px_rgba(35,25,22,0.04)]">
          <div className="border-b border-outline-variant/60 px-4 py-3 text-label-sm font-semibold uppercase tracking-wider text-outline">
            INBOX MESSAGES ({messages.length})
          </div>

          {messages.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="Inbox is clear"
              description="No messages match the current filter."
            />
          ) : (
            <div className="max-h-[660px] divide-y divide-outline-variant/50 overflow-y-auto">
              {messages.map((message) => {
                const active = message.id === selectedId;
                const hasReplies = (message.replies?.length ?? 0) > 0;
                const isUnread = message.status === "unread";

                return (
                  <div
                    key={message.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openMessage(message)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openMessage(message);
                      }
                    }}
                    className={`group w-full cursor-pointer px-4 py-3.5 text-left transition-colors ${active ? "bg-primary-fixed/50" : "hover:bg-surface-container-low/60"
                      }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-container-high text-label-sm font-semibold text-on-surface">
                        {initials(message.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate font-label-md font-semibold text-on-surface">
                            {message.name}
                          </p>
                          <span className="shrink-0 text-label-sm text-outline">
                            {relativeDate(message.createdAt, liveNow ?? undefined)}
                          </span>
                        </div>
                        <p className="truncate text-body-sm font-medium text-on-surface-variant">
                          {message.subject}
                        </p>
                        {message.context ? (
                          <span className="mt-0.5 inline-block truncate text-label-sm text-primary">
                            {message.context}
                          </span>
                        ) : null}
                        <p className="mt-1 line-clamp-2 text-body-sm text-outline">
                          {message.body}
                        </p>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {isUnread ? (
                              <Pill tone="warning">Unread</Pill>
                            ) : null}
                            {hasReplies ? (
                              <span className="text-label-sm text-outline">
                                {message.replies!.length} {message.replies!.length === 1 ? "reply" : "replies"}
                              </span>
                            ) : null}
                          </div>

                          <Tooltip content={isUnread ? "Mark as read" : "Mark as unread"}>
                            <button
                              type="button"
                              disabled={updating}
                              onClick={(e) => {
                                e.stopPropagation();
                                mutate(message.id, {
                                  status: isUnread ? "read" : "unread",
                                });
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-outline transition-colors hover:bg-surface-container-high hover:text-primary disabled:opacity-50"
                            >
                              {isUnread ? (
                                <>
                                  <MailOpen size={12} />
                                  Mark read
                                </>
                              ) : (
                                <>
                                  <Mail size={12} />
                                  Mark unread
                                </>
                              )}
                            </button>
                          </Tooltip>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Message Detail Card */}
        <div className="rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-[0_2px_10px_rgba(5,45,22,0.04)]">
          {selected ? (
            <div className="flex h-full flex-col">
              {/* Top-Right Action Toolbar (above subject & sender details) */}
              <div className="mb-4 flex flex-wrap items-center justify-end gap-2 border-b border-outline-variant/40 pb-4">
                <a
                  href={`mailto:${selected.email}?subject=${encodeURIComponent(
                    `Re: ${selected.subject}`,
                  )}`}
                  className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-surface-container-lowest px-3 font-label-md text-label-sm text-on-surface shadow-2xs transition-all hover:bg-surface-container-low active:scale-[0.98]"
                >
                  <Reply size={14} />
                  Open in Mail Client
                </a>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={updating}
                  onClick={() =>
                    mutate(selected.id, {
                      status: selected.status === "unread" ? "read" : "unread",
                    })
                  }
                  className="cursor-pointer"
                >
                  {selected.status === "unread" ? (
                    <>
                      <MailOpen size={14} />
                      Mark as read
                    </>
                  ) : (
                    <>
                      <Mail size={14} />
                      Mark as unread
                    </>
                  )}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={updating}
                  onClick={() =>
                    mutate(selected.id, {
                      status: selected.status === "archived" ? "read" : "archived",
                    })
                  }
                  className="cursor-pointer"
                >
                  <Archive size={14} />
                  {selected.status === "archived" ? "Move to inbox" : "Archive"}
                </Button>
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => setDeleteCandidate(selected)}
                  className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-surface-container-lowest px-3 font-label-md text-label-sm text-error shadow-2xs transition-all hover:border-error/60 hover:bg-error-container/40 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  Delete
                </button>
                <span
                  aria-hidden="true"
                  className="mx-0.5 hidden h-5 w-px bg-outline-variant/60 sm:inline-block"
                />
                <Tooltip content="Close message">
                  <button
                    type="button"
                    onClick={closeMessage}
                    aria-label="Close message"
                    className="grid size-8 cursor-pointer place-items-center rounded-full bg-surface-container-low text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
                  >
                    <X size={16} />
                  </button>
                </Tooltip>
              </div>

              {/* Message Subject & Sender Info */}
              <div className="flex items-start gap-3 border-b border-outline-variant/60 pb-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-fixed font-headline font-semibold text-on-primary-fixed">
                  {initials(selected.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                      {selected.subject}
                    </h2>
                    <Pill
                      tone={
                        selected.status === "unread"
                          ? "warning"
                          : selected.status === "archived"
                            ? "neutral"
                            : "forest"
                      }
                    >
                      {selected.status}
                    </Pill>
                  </div>
                  <p className="text-body-sm text-on-surface-variant">
                    {selected.name} · <span className="font-mono text-outline">{selected.email}</span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="text-label-sm text-outline">
                      {formatDateTime(selected.createdAt)}
                    </span>
                    {selected.source ? (
                      <span className="rounded-md bg-surface-container-high px-2 py-0.5 text-label-sm font-semibold uppercase tracking-wide text-on-surface-variant">
                        {selected.source === "email"
                          ? "Inbound Email"
                          : selected.source === "customer_inquiry"
                            ? "Order Inquiry"
                            : "Web Contact"}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              {selected.context ? (
                <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5 text-body-sm text-primary">
                  <strong className="font-semibold">Context:</strong> {selected.context}
                </div>
              ) : null}

              {/* Message Body */}
              <div className="mt-4 whitespace-pre-line rounded-lg bg-surface-container-low p-5 text-body-md leading-relaxed text-on-surface">
                {selected.body}
              </div>

              {/* Previous Thread Replies */}
              {selected.replies && selected.replies.length > 0 ? (
                <div className="mt-5 space-y-3">
                  <p className="text-label-sm font-semibold uppercase tracking-wider text-outline">
                    RESPONSE HISTORY ({selected.replies.length})
                  </p>
                  {selected.replies.map((reply) => (
                    <div
                      key={reply.id}
                      className="rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-4 shadow-xs"
                    >
                      <div className="flex items-center justify-between text-label-sm text-on-surface-variant">
                        <span className="font-semibold text-primary">Admin ({reply.sender})</span>
                        <span className="text-outline">{formatDateTime(reply.sentAt)}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-body-sm text-on-surface">
                        {reply.body}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* In-Dashboard Reply Box */}
              <div className="mt-6 rounded-lg border border-outline-variant/60 bg-surface-container-low/50 p-4">
                <Label htmlFor="admin-reply-textarea">
                  <span className="flex items-center gap-2 font-label-md font-semibold text-on-surface">
                    <CornerDownRight size={16} />
                    Reply to {selected.name} ({selected.email})
                  </span>
                </Label>
                <textarea
                  id="admin-reply-textarea"
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Write your response to ${selected.name} here...`}
                  className="mt-2 w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-label-sm text-outline">
                    Recorded in message log and dispatched to customer.
                  </p>
                  <Button
                    variant="primary"
                    disabled={updating || !replyText.trim()}
                    onClick={handleSendReply}
                  >
                    <Send size={15} />
                    {updating ? "Sending…" : "Send Reply"}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={Mail}
              title="Select a message"
              description="Choose an inquiry from the left panel to review its contents and reply."
            />
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteCandidate)}
        onClose={() => setDeleteCandidate(null)}
        title="Confirm Deletion"
        width="max-w-md"
      >
        {deleteCandidate ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-error/20 bg-error-container/40 p-4 text-on-surface">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-error" />
              <div className="text-body-sm">
                <p className="font-semibold text-on-surface">
                  Delete message &quot;{deleteCandidate.subject}&quot;?
                </p>
                <p className="mt-1 text-on-surface-variant">
                  This inquiry from {deleteCandidate.name} ({deleteCandidate.email}) will be permanently deleted from the admin console.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-outline-variant/60 pt-4">
              <Button
                variant="ghost"
                onClick={() => setDeleteCandidate(null)}
                disabled={updating}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={updating}
                onClick={() => mutate(deleteCandidate.id, { delete: true })}
              >
                {updating ? "Deleting…" : "Yes, Delete Message"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
