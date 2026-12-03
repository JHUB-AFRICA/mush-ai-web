"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Download, Mail, Trash2, Users } from "lucide-react";
import { relativeDate } from "@/lib/admin/format";
import type { AdminView, SubscriberStatus } from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import {
  Button,
  EmptyState,
  FilterCard,
  Input,
  Modal,
  PageHeader,
  Pill,
  Select,
  StatCard,
} from "./ui";

export default function NewsletterView({ data }: { data: AdminView }) {
  const router = useRouter();
  const toast = useAdminToast();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | SubscriberStatus>("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [deleteCandidate, setDeleteCandidate] = useState<string | null>(null);
  const [updating, startUpdating] = useTransition();

  const subscribers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.subscribers
      .filter((entry) => status === "all" || entry.status === status)
      .filter((entry) => (needle ? entry.email.toLowerCase().includes(needle) : true))
      .sort((a, b) => {
        const diff = a.createdAt.localeCompare(b.createdAt);
        return sortAsc ? diff : -diff;
      });
  }, [data.subscribers, query, status, sortAsc]);

  const active = data.subscribers.filter((entry) => entry.status === "active").length;
  const unsubscribed = data.subscribers.length - active;

  function mutate(id: string, payload: { status?: SubscriberStatus; delete?: boolean }) {
    const email =
      data.subscribers.find((entry) => entry.id === id)?.email ?? "Subscriber";
    startUpdating(async () => {
      const response = await fetch(`/api/admin/subscribers/${id}`, {
        method: payload.delete ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: payload.delete ? undefined : JSON.stringify({ status: payload.status }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(body?.error ?? "Could not update the subscriber.");
        return;
      }
      setDeleteCandidate(null);
      if (payload.delete) {
        toast.success(`${email} removed from newsletter registry.`);
      } else if (payload.status) {
        toast.success(
          payload.status === "active"
            ? `${email} re-activated.`
            : `${email} marked as unsubscribed.`,
        );
      }
      router.refresh();
    });
  }

  function exportCsv() {
    const rows = [
      ["email", "status", "subscribed_at"],
      ...subscribers.map((entry) => [entry.email, entry.status, entry.createdAt]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `smartmushroom-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${subscribers.length} subscriber(s) to CSV.`);
  }

  return (
    <>
      <PageHeader
        title="NEWSLETTER"
        description="Grow your subscriber audience, track opt-in health, and export broadcast mailing lists."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={exportCsv}>
              <Download size={15} />
              Export CSV
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total subscribers"
          value={String(data.subscribers.length)}
          hint="All recorded mailing contacts"
          icon={Mail}
        />
        <StatCard
          label="Active audience"
          value={String(active)}
          hint="Eligible for newsletter dispatches"
          icon={Users}
          tone="forest"
        />
        <StatCard
          label="Unsubscribed"
          value={String(unsubscribed)}
          hint="Opted out of marketing updates"
          icon={Mail}
          tone="neutral"
        />
      </div>

      <div className="mt-6">
        <FilterCard
          title="Filters"
          subtitle="Refine subscriber list"
          sortAsc={sortAsc}
          onToggleSort={() => setSortAsc(!sortAsc)}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="relative">
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search subscriber by email address..."
                />
              </div>
              <p className="mt-1 text-label-sm text-outline">
                Search verified mailing contacts and newsletter recipients.
              </p>
            </div>

            <div>
              <div className="relative">
                <Select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "all" | SubscriberStatus)}
                >
                  <option value="all">All Subscription States</option>
                  <option value="active">Active Subscribers</option>
                  <option value="unsubscribed">Unsubscribed</option>
                </Select>
              </div>
              <p className="mt-1 text-label-sm text-outline">
                Filter by subscription status.
              </p>
            </div>
          </div>
        </FilterCard>
      </div>

      {/* Structured Subscribers Table */}
      <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest shadow-[0_2px_10px_rgba(5,45,22,0.04)]">
        {subscribers.length === 0 ? (
          <EmptyState
            icon={Mail}
            title="No subscribers found"
            description="Try a different email or status filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-body-sm">
              <thead className="border-b border-outline-variant/60 bg-surface-container-low text-label-sm font-semibold uppercase tracking-wider text-outline">
                <tr>
                  <th className="px-5 py-3">SUBSCRIBER EMAIL</th>
                  <th className="px-5 py-3">STATUS</th>
                  <th className="px-5 py-3">JOINED</th>
                  <th className="px-5 py-3 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/50">
                {subscribers.map((entry) => (
                  <tr key={entry.id} className="transition-colors hover:bg-surface-container-low/60">
                    <td className="px-5 py-3.5 font-label-md font-semibold text-on-surface">
                      {entry.email}
                    </td>
                    <td className="px-5 py-3.5">
                      <Pill tone={entry.status === "active" ? "forest" : "neutral"}>
                        {entry.status}
                      </Pill>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-on-surface-variant">
                      {relativeDate(entry.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={updating}
                          onClick={() =>
                            mutate(entry.id, {
                              status: entry.status === "active" ? "unsubscribed" : "active",
                            })
                          }
                        >
                          {entry.status === "active" ? "Unsubscribe" : "Re-activate"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={updating}
                          onClick={() => setDeleteCandidate(entry.id)}
                          className="text-error hover:bg-error-container/40"
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteCandidate)}
        onClose={() => setDeleteCandidate(null)}
        title="Remove Subscriber"
        width="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-body-sm text-on-surface-variant">
            Are you sure you want to permanently remove this subscriber email from your newsletter registry?
          </p>
          <div className="flex justify-end gap-2 border-t border-outline-variant/60 pt-4">
            <Button variant="ghost" onClick={() => setDeleteCandidate(null)} disabled={updating}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={updating}
              onClick={() => deleteCandidate && mutate(deleteCandidate, { delete: true })}
            >
              {updating ? "Removing…" : "Yes, Remove"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
