"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Archive,
  Calendar,
  Eye,
  Inbox,
  Mail,
  MailOpen,
  MoreVertical,
  Reply,
  Search,
  Trash2,
} from "lucide-react";
import { formatDateTime, relativeDate } from "@/lib/admin/format";
import type { ServerPagination } from "@/lib/admin/pagination";
import type { AdminMessage, AdminView, MessageStatus } from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import { useServerPagination } from "./useServerPagination";
import {
  Button,
  ConfirmDialog,
  DataTableContainer,
  EmptyState,
  FilterCard,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Pill,
  Select,
  Tooltip,
} from "./ui";
import { useLiveNow } from "./useLiveNow";

const PAGE_SIZE = 10;

export default function ContactMessagesView({
  data,
  serverPagination,
}: {
  data: AdminView;
  serverPagination?: ServerPagination;
}) {
  const router = useRouter();
  const toast = useAdminToast();
  const liveNow = useLiveNow(30_000);
  const { goToPage } = useServerPagination();

  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | MessageStatus>("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<AdminMessage | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [updating, startUpdating] = useTransition();

  useEffect(() => {
    if (!openMenuId) return;
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [openMenuId]);

  const messages = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.messages
      .filter((m) => (statusFilter === "all" ? true : m.status === statusFilter))
      .filter((m) => (dateFilter ? m.createdAt.startsWith(dateFilter) : true))
      .filter((m) =>
        needle
          ? `${m.name} ${m.email} ${m.subject} ${m.body}`.toLowerCase().includes(needle)
          : true,
      )
      .sort((a, b) => {
        const diff = a.createdAt.localeCompare(b.createdAt);
        return sortAsc ? diff : -diff;
      });
  }, [data.messages, query, dateFilter, statusFilter, sortAsc]);

  const totalPages = serverPagination
    ? serverPagination.totalPages
    : Math.max(1, Math.ceil(messages.length / PAGE_SIZE));
  const safePage = serverPagination ? serverPagination.page : Math.min(page, totalPages);
  const pagedMessages = serverPagination
    ? messages
    : messages.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selected = data.messages.find((m) => m.id === selectedId) ?? null;

  function updateMessage(
    id: string,
    payload: { status?: MessageStatus; delete?: boolean; silent?: boolean },
  ) {
    setOpenMenuId(null);
    startUpdating(async () => {
      const response = await fetch(`/api/admin/messages/${id}`, {
        method: payload.delete ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: payload.delete ? undefined : JSON.stringify({ status: payload.status }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(body?.error ?? "Could not update message.");
        return;
      }
      if (payload.delete) {
        setDeleteCandidate(null);
        if (selectedId === id) setSelectedId(null);
        toast.success("Message deleted.");
      } else if (payload.status && !payload.silent) {
        toast.success(
          payload.status === "unread"
            ? "Marked as new."
            : `Marked as ${payload.status}.`,
        );
      }
      router.refresh();
    });
  }

  function openMessage(message: AdminMessage) {
    setOpenMenuId(null);
    setSelectedId(message.id);
    if (message.status === "unread") {
      updateMessage(message.id, { status: "read", silent: true });
    }
  }

  function statusLabel(status: MessageStatus) {
    if (status === "unread") return "New";
    if (status === "archived") return "Archived";
    return "Read";
  }

  function statusTone(status: MessageStatus) {
    if (status === "unread") return "forest" as const;
    if (status === "archived") return "neutral" as const;
    return "neutral" as const;
  }

  return (
    <>
      <PageHeader
        title="Contact Messages"
        description="Messages submitted through the storefront contact form."
      />

      <FilterCard
        title="Filters"
        subtitle="Refine results"
        sortAsc={sortAsc}
        onToggleSort={() => setSortAsc((v) => !v)}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-3 text-outline"
              />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by email or message..."
                className="pl-9"
              />
            </div>

            <div className="relative">
              <Calendar
                size={15}
                className="pointer-events-none absolute left-3 top-3 text-outline"
              />
              <Input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by received date"
                className="pl-9"
              />
            </div>
          </div>

          <div className="sm:max-w-md">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "all" | MessageStatus);
                setPage(1);
              }}
            >
              <option value="all">All statuses</option>
              <option value="unread">New</option>
              <option value="read">Read</option>
              <option value="archived">Archived</option>
            </Select>
          </div>

          <p className="text-xs text-outline">
            New messages have not been opened yet.
          </p>
        </div>
      </FilterCard>

      <DataTableContainer className="border border-outline-variant/60">
        {messages.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No contact messages"
            description="Messages submitted through your website contact form will appear here."
          />
        ) : viewMode === "list" ? (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-outline-variant/50 bg-surface-container-low/70 text-[11px] font-semibold uppercase tracking-wider text-outline">
              <tr>
                <th className="px-6 py-3.5">From</th>
                <th className="px-6 py-3.5">Message</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Received</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40 bg-surface-container-lowest">
              {pagedMessages.map((message) => {
                const menuOpen = openMenuId === message.id;

                return (
                  <tr
                    key={message.id}
                    onClick={() => openMessage(message)}
                    className="group cursor-pointer transition-colors hover:bg-surface-container-low/60"
                  >
                    <td className="px-6 py-4">
                      <p className="font-semibold text-on-surface group-hover:text-primary">
                        {message.email}
                      </p>
                      <p className="text-xs text-outline">{message.name}</p>
                    </td>

                    <td className="px-6 py-4">
                      <p className="font-medium text-on-surface line-clamp-1">
                        {message.subject}
                      </p>
                      <p className="max-w-md truncate text-xs text-on-surface-variant">
                        {message.body}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4">
                      <Pill tone={statusTone(message.status)}>
                        {statusLabel(message.status)}
                      </Pill>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-xs text-on-surface-variant">
                      {relativeDate(message.createdAt, liveNow ?? undefined)}
                    </td>

                    <td
                      className="whitespace-nowrap px-6 py-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="relative inline-flex items-center gap-1.5">
                        <Tooltip content="View message">
                          <button
                            type="button"
                            aria-label={`View message from ${message.name}`}
                            onClick={() => openMessage(message)}
                            className="grid size-8 cursor-pointer place-items-center rounded-full border border-outline-variant/70 bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-primary-fixed/40 hover:text-primary"
                          >
                            <Eye size={14} />
                          </button>
                        </Tooltip>

                        <div
                          className="relative"
                          ref={menuOpen ? menuRef : undefined}
                        >
                          <Tooltip content="More actions">
                            <button
                              type="button"
                              aria-label="More actions"
                              onClick={() => setOpenMenuId(menuOpen ? null : message.id)}
                              className="grid size-8 cursor-pointer place-items-center rounded-full border border-outline-variant/70 bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-surface-container-low hover:text-on-surface"
                            >
                              <MoreVertical size={14} />
                            </button>
                          </Tooltip>

                          {menuOpen ? (
                            <div className="absolute right-0 top-10 z-30 w-44 overflow-hidden rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-1.5 text-left shadow-[0_12px_32px_rgba(5,45,22,0.14)]">
                              <button
                                type="button"
                                onClick={() => openMessage(message)}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                              >
                                <Eye size={13} className="text-primary" />
                                View message
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateMessage(message.id, {
                                    status: message.status === "unread" ? "read" : "unread",
                                  })
                                }
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                              >
                                {message.status === "unread" ? (
                                  <>
                                    <MailOpen size={13} />
                                    Mark as read
                                  </>
                                ) : (
                                  <>
                                    <Mail size={13} />
                                    Mark as new
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateMessage(message.id, {
                                    status: message.status === "archived" ? "read" : "archived",
                                  })
                                }
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                              >
                                <Archive size={13} />
                                {message.status === "archived" ? "Unarchive" : "Archive"}
                              </button>
                              <div className="my-1 border-t border-outline-variant/40" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDeleteCandidate(message);
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-secondary hover:bg-secondary/10"
                              >
                                <Trash2 size={13} />
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {pagedMessages.map((message) => (
              <div
                key={message.id}
                onClick={() => openMessage(message)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openMessage(message);
                  }
                }}
                className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-4 transition-all hover:border-primary/40 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Pill tone={statusTone(message.status)}>
                      {statusLabel(message.status)}
                    </Pill>
                    <span className="text-xs text-outline">
                      {relativeDate(message.createdAt, liveNow ?? undefined)}
                    </span>
                  </div>
                  <p className="mt-2.5 truncate font-semibold text-sm text-on-surface group-hover:text-primary">
                    {message.subject}
                  </p>
                  <p className="truncate text-xs text-outline">
                    {message.name} · {message.email}
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-on-surface-variant">
                    {message.body}
                  </p>
                </div>

                <div
                  className="mt-4 flex items-center justify-between border-t border-outline-variant/40 pt-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => openMessage(message)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    <Eye size={13} />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteCandidate(message)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-secondary hover:underline"
                  >
                    <Trash2 size={12} />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Pagination
          page={safePage}
          pageSize={serverPagination?.pageSize ?? PAGE_SIZE}
          totalItems={serverPagination?.totalItems ?? messages.length}
          onPageChange={(next) => (serverPagination ? goToPage(next) : setPage(next))}
          itemLabel="records"
        />
      </DataTableContainer>

      {/* View Contact Message Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.subject ?? "Contact Message"}
        width="max-w-lg"
      >
        {selected ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 pb-3">
              <div>
                <p className="font-semibold text-sm text-on-surface">{selected.name}</p>
                <p className="text-xs text-outline">{selected.email}</p>
              </div>
              <div className="text-right">
                <Pill tone={statusTone(selected.status)}>{statusLabel(selected.status)}</Pill>
                <p className="mt-1 text-[11px] text-outline">
                  {formatDateTime(selected.createdAt)}
                </p>
              </div>
            </div>

            <div className="whitespace-pre-line rounded-xl bg-surface-container-low p-4 text-sm leading-relaxed text-on-surface">
              {selected.body}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/50 pt-4">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={updating}
                  onClick={() =>
                    updateMessage(selected.id, {
                      status: selected.status === "archived" ? "read" : "archived",
                    })
                  }
                >
                  <Archive size={14} />
                  {selected.status === "archived" ? "Unarchive" : "Archive"}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={updating}
                  onClick={() => setDeleteCandidate(selected)}
                >
                  <Trash2 size={14} />
                  Delete
                </Button>
              </div>

              <a
                href={`mailto:${selected.email}?subject=${encodeURIComponent(
                  `Re: ${selected.subject}`,
                )}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-on-primary transition-colors hover:bg-primary/90"
              >
                <Reply size={14} />
                Reply via Email
              </a>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteCandidate)}
        onClose={() => setDeleteCandidate(null)}
        onConfirm={() => {
          if (deleteCandidate) {
            updateMessage(deleteCandidate.id, { delete: true });
          }
        }}
        title="Delete Contact Message"
        description={
          deleteCandidate ? (
            <>
              Permanently delete the message from{" "}
              <strong className="text-on-surface">{deleteCandidate.name}</strong> (
              {deleteCandidate.email})?
            </>
          ) : null
        }
        confirmLabel={updating ? "Deleting…" : "Yes, Delete"}
        busy={updating}
      />
    </>
  );
}
