"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Check,
  CheckCheck,
  Eye,
  History,
  Mail,
  Maximize2,
  MessageCircle,
  Minimize2,
  Search,
  X,
} from "lucide-react";
import { formatDateTime, relativeDate } from "@/lib/admin/format";
import type { ServerPagination } from "@/lib/admin/pagination";
import type { AdminView, OutgoingMessageLog } from "@/lib/admin/types";
import {
  DataTableContainer,
  EmptyState,
  FilterCard,
  Input,
  PageHeader,
  Pagination,
  Pill,
  Select,
  Tooltip,
} from "./ui";
import { useLiveNow } from "./useLiveNow";
import { useServerPagination } from "./useServerPagination";

function renderWhatsAppBold(text: string) {
  const parts = text.split(/(\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <strong key={i} className="font-semibold text-on-surface">
          {part.slice(1, -1)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export default function EmailLogsView({
  data,
  serverPagination,
}: {
  data: AdminView;
  serverPagination?: ServerPagination;
}) {
  const liveNow = useLiveNow(30_000);
  const { goToPage } = useServerPagination();
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "sent" | "skipped" | "failed">("all");
  const [channelFilter, setChannelFilter] = useState<"all" | "email" | "whatsapp">("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [viewingLog, setViewingLog] = useState<OutgoingMessageLog | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!viewingLog) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setViewingLog(null);
        setFullscreen(false);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [viewingLog]);

  const logs = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data.outgoingLogs ?? [])
      .filter((log) => {
        if (statusFilter !== "all" && log.status !== statusFilter) return false;
        if (channelFilter !== "all" && log.channel !== channelFilter) return false;
        if (dateFilter && !log.sentAt.startsWith(dateFilter)) return false;
        if (!needle) return true;
        return `${log.recipient} ${log.templateName} ${log.subject ?? ""} ${log.preview}`
          .toLowerCase()
          .includes(needle);
      })
      .sort((a, b) => {
        const diff = a.sentAt.localeCompare(b.sentAt);
        return sortAsc ? diff : -diff;
      });
  }, [data.outgoingLogs, query, dateFilter, statusFilter, channelFilter, sortAsc]);

  return (
    <>
      <PageHeader
        title="Outbox"
        description="Track and inspect every outgoing email and WhatsApp message sent by the system."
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
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-3 text-outline" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by recipient, template, or subject..."
              className="pl-9"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Calendar
                size={15}
                className="pointer-events-none absolute left-3 top-3 text-outline"
              />
              <Input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by sent date"
                className="pl-9"
              />
            </div>

            <Select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "sent" | "skipped" | "failed")
              }
            >
              <option value="all">All delivery statuses</option>
              <option value="sent">Delivered</option>
              <option value="skipped">Skipped</option>
              <option value="failed">Failed</option>
            </Select>

            <Select
              value={channelFilter}
              onChange={(e) =>
                setChannelFilter(e.target.value as "all" | "email" | "whatsapp")
              }
            >
              <option value="all">All channels</option>
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp</option>
            </Select>
          </div>

          <p className="text-xs text-outline">
            Click any message to view the exact email or WhatsApp message that was sent.
          </p>
        </div>
      </FilterCard>

      {logs.length === 0 ? (
        <DataTableContainer>
          <EmptyState
            icon={History}
            title="No outgoing messages logged"
            description="Automated emails, WhatsApp notifications, and test sends will appear here."
          />
        </DataTableContainer>
      ) : viewMode === "list" ? (
        <DataTableContainer className="border border-outline-variant/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-outline-variant/50 bg-surface-container-low text-[11px] font-semibold uppercase tracking-wider text-outline">
              <tr>
                <th className="px-5 py-3.5">Recipient</th>
                <th className="px-5 py-3.5">Message</th>
                <th className="px-5 py-3.5">Channel</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Sent</th>
                <th className="px-5 py-3.5 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40 bg-surface-container-lowest">
              {logs.map((log) => (
                <tr
                  key={log.id}
                  onClick={() => {
                    setViewingLog(log);
                    setFullscreen(false);
                  }}
                  className="group cursor-pointer hover:bg-surface-container-low/50"
                >
                  <td className="whitespace-nowrap px-5 py-3.5 font-medium text-on-surface group-hover:text-primary">
                    {log.recipient}
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-on-surface">
                      {log.subject || log.templateName}
                    </p>
                    <p className="max-w-md truncate text-xs text-outline">
                      {log.error ? (
                        <span className="text-secondary">{log.error}</span>
                      ) : (
                        log.templateName
                      )}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-variant">
                      {log.channel === "whatsapp" ? (
                        <MessageCircle size={13} className="text-primary" />
                      ) : (
                        <Mail size={13} className="text-primary" />
                      )}
                      {log.channel === "whatsapp" ? "WhatsApp" : "Email"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <Pill
                      tone={
                        log.status === "sent"
                          ? "forest"
                          : log.status === "skipped"
                            ? "warning"
                            : "ember"
                      }
                    >
                      {log.status === "sent" ? (
                        <>
                          <Check size={11} className="mr-1" />
                          Delivered
                        </>
                      ) : log.status === "skipped" ? (
                        "Skipped"
                      ) : (
                        "Failed"
                      )}
                    </Pill>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs text-on-surface-variant">
                    <p className="font-medium text-on-surface">
                      {relativeDate(log.sentAt, liveNow ?? undefined)}
                    </p>
                    <p className="text-outline">{formatDateTime(log.sentAt)}</p>
                  </td>
                  <td
                    className="whitespace-nowrap px-5 py-3.5 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Tooltip content="View sent message">
                      <button
                        type="button"
                        aria-label={`View message sent to ${log.recipient}`}
                        onClick={() => {
                          setViewingLog(log);
                          setFullscreen(false);
                        }}
                        className="inline-grid size-8 place-items-center rounded-full border border-outline-variant/70 bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                      >
                        <Eye size={14} />
                      </button>
                    </Tooltip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {serverPagination ? (
            <Pagination
              page={serverPagination.page}
              pageSize={serverPagination.pageSize}
              totalItems={serverPagination.totalItems}
              onPageChange={goToPage}
              itemLabel="messages"
            />
          ) : null}
        </DataTableContainer>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {logs.map((log) => (
            <div
              key={log.id}
              onClick={() => {
                setViewingLog(log);
                setFullscreen(false);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setViewingLog(log);
                  setFullscreen(false);
                }
              }}
              className="group cursor-pointer rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-[0_2px_10px_rgba(5,45,22,0.03)] transition-all hover:border-primary/40"
            >
              <div className="flex items-start justify-between gap-3 border-b border-outline-variant/40 pb-3">
                <p className="truncate font-semibold text-sm text-on-surface group-hover:text-primary">
                  {log.recipient}
                </p>
                <span className="shrink-0 text-xs text-outline">
                  {relativeDate(log.sentAt, liveNow ?? undefined)}
                </span>
              </div>

              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <span className="uppercase tracking-wider text-outline">
                    {log.channel === "whatsapp" ? "WhatsApp" : "Email"}
                  </span>
                  <div className="text-right">
                    <p className="font-semibold text-on-surface">
                      {log.subject || log.templateName}
                    </p>
                    <p className="text-outline">{log.templateName}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="uppercase tracking-wider text-outline">Status</span>
                  <Pill
                    tone={
                      log.status === "sent"
                        ? "forest"
                        : log.status === "skipped"
                          ? "warning"
                          : "ember"
                    }
                  >
                    {log.status === "sent"
                      ? "Delivered"
                      : log.status === "skipped"
                        ? "Skipped"
                        : "Failed"}
                  </Pill>
                </div>

                {log.error ? (
                  <p className="rounded-lg bg-secondary/10 px-3 py-2 text-[11px] text-secondary">
                    {log.error}
                  </p>
                ) : null}

                <div className="flex items-center justify-end border-t border-outline-variant/40 pt-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <Eye size={13} />
                    View message
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {viewMode === "grid" && serverPagination && serverPagination.totalPages > 1 ? (
        <div className="mt-4 overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest">
          <Pagination
            page={serverPagination.page}
            pageSize={serverPagination.pageSize}
            totalItems={serverPagination.totalItems}
            onPageChange={goToPage}
            itemLabel="messages"
          />
        </div>
      ) : null}

      {/* SENT MESSAGE VIEWER MODAL */}
      {viewingLog ? (
        <div
          className={`fixed inset-0 z-[110] flex items-center justify-center bg-black/45 backdrop-blur-[2px] ${
            fullscreen ? "p-0" : "p-3 sm:p-6"
          }`}
          onClick={() => {
            setViewingLog(null);
            setFullscreen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={viewingLog.templateName}
            onClick={(e) => e.stopPropagation()}
            className={`flex flex-col overflow-hidden bg-surface shadow-[0_24px_64px_rgba(5,45,22,0.28)] transition-all ${
              fullscreen
                ? "h-screen w-screen rounded-none border-0"
                : "h-[86vh] w-full max-w-3xl rounded-2xl border border-outline-variant/60"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 bg-surface px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-headline text-lg font-bold text-on-surface">
                    {viewingLog.templateName}
                  </h2>
                  <Pill
                    tone={
                      viewingLog.status === "sent"
                        ? "forest"
                        : viewingLog.status === "skipped"
                          ? "warning"
                          : "ember"
                    }
                  >
                    {viewingLog.status === "sent"
                      ? "Delivered"
                      : viewingLog.status === "skipped"
                        ? "Skipped"
                        : "Failed"}
                  </Pill>
                </div>
                <p className="mt-0.5 truncate text-xs text-on-surface-variant">
                  To: <strong className="text-on-surface">{viewingLog.recipient}</strong> ·{" "}
                  {formatDateTime(viewingLog.sentAt)}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <Tooltip content={fullscreen ? "Exit full page" : "Expand full page"}>
                  <button
                    type="button"
                    aria-label={fullscreen ? "Exit full page" : "Expand full page"}
                    onClick={() => setFullscreen((v) => !v)}
                    className="grid size-8 place-items-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                  >
                    {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                  </button>
                </Tooltip>
                <Tooltip content="Close">
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => {
                      setViewingLog(null);
                      setFullscreen(false);
                    }}
                    className="grid size-8 place-items-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                  >
                    <X size={17} />
                  </button>
                </Tooltip>
              </div>
            </div>

            {viewingLog.subject ? (
              <div className="border-b border-outline-variant/40 bg-surface-container-lowest/80 px-6 py-2.5 text-xs text-on-surface-variant">
                <span className="font-medium text-outline">Subject:</span>{" "}
                <strong className="text-on-surface">{viewingLog.subject}</strong>
              </div>
            ) : null}

            {viewingLog.error ? (
              <div className="border-b border-secondary/30 bg-secondary-fixed/60 px-6 py-2.5 text-xs font-medium text-secondary">
                Delivery note: {viewingLog.error}
              </div>
            ) : null}

            <div className="flex-1 overflow-hidden bg-surface">
              {viewingLog.channel === "email" ? (
                viewingLog.html ? (
                  <iframe
                    title={`Sent email to ${viewingLog.recipient}`}
                    srcDoc={viewingLog.html}
                    sandbox="allow-same-origin"
                    className="h-full w-full border-0 bg-surface"
                  />
                ) : (
                  <div className="h-full overflow-y-auto p-6">
                    <div className="mx-auto max-w-xl whitespace-pre-line rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 text-sm leading-relaxed text-on-surface">
                      {viewingLog.bodyText || viewingLog.preview}
                    </div>
                  </div>
                )
              ) : (
                <div className="flex h-full items-start justify-center overflow-y-auto p-6">
                  <div className="w-full max-w-md overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-low shadow-md">
                    <div className="flex items-center gap-3 bg-primary px-4 py-3 text-on-primary">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/smartmushroom_logo.png"
                        alt="SmartMushroom"
                        className="size-8 rounded-full bg-white p-1 object-contain"
                      />
                      <div>
                        <p className="text-sm font-semibold">SmartMushroom Kenya</p>
                        <p className="text-[11px] text-primary-fixed-dim">
                          Sent to {viewingLog.recipient}
                        </p>
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="rounded-xl rounded-tl-none bg-surface-container-lowest p-4 text-[13.5px] leading-relaxed text-on-surface shadow-2xs">
                        <div className="whitespace-pre-line">
                          {renderWhatsAppBold(viewingLog.bodyText || viewingLog.preview)}
                        </div>
                        <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-outline">
                          <span>{formatDateTime(viewingLog.sentAt)}</span>
                          <CheckCheck size={14} className="text-primary" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
