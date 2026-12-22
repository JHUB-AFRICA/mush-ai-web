"use client";

import { useMemo, useState } from "react";
import { Calendar, Check, History, Mail, MessageCircle, Search } from "lucide-react";
import { formatDateTime, relativeDate } from "@/lib/admin/format";
import type { ServerPagination } from "@/lib/admin/pagination";
import type { AdminView } from "@/lib/admin/types";
import {
  DataTableContainer,
  EmptyState,
  FilterCard,
  Input,
  PageHeader,
  Pagination,
  Pill,
  Select,
} from "./ui";
import { useLiveNow } from "./useLiveNow";
import { useServerPagination } from "./useServerPagination";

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
        description="Track every outgoing email and WhatsApp message, including sends that were skipped by preferences."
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
            Skipped messages were paused in Settings or sent before credentials were configured.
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
            <thead className="border-b border-outline-variant/50 bg-surface-container-low/70 text-[11px] font-semibold uppercase tracking-wider text-outline">
              <tr>
                <th className="px-5 py-3.5">Recipient</th>
                <th className="px-5 py-3.5">Message</th>
                <th className="px-5 py-3.5">Channel</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Sent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40 bg-surface-container-lowest">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-surface-container-low/50">
                  <td className="whitespace-nowrap px-5 py-3.5 font-medium text-on-surface">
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
                        <MessageCircle size={13} className="text-emerald-700" />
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
        /* Grid View matching reference Image 3 */
        <div className="grid gap-4 sm:grid-cols-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-[0_2px_10px_rgba(5,45,22,0.03)]"
            >
              <div className="flex items-start justify-between gap-3 border-b border-outline-variant/40 pb-3">
                <p className="truncate font-semibold text-sm text-on-surface">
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
                  <span className="uppercase tracking-wider text-outline">Channel</span>
                  <span className="inline-flex items-center rounded-full border border-outline-variant/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                    {log.channel === "whatsapp" ? "WhatsApp" : "Email"}
                  </span>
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
              </div>
            </div>
          ))}
        </div>
      )}
      {viewMode === "grid" && serverPagination ? (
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
    </>
  );
}
