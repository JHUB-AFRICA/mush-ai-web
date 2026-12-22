"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Bell,
  Check,
  ChevronRight,
  Loader2,
  MessageSquare,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCartMinus,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { formatDateTime, relativeDate } from "@/lib/admin/format";
import type { ServerPagination } from "@/lib/admin/pagination";
import type { AdminNotification } from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import {
  ConfirmDialog,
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

const CATEGORY_META: Record<
  AdminNotification["category"],
  { label: string; icon: LucideIcon; tone: string }
> = {
  order: {
    label: "Orders",
    icon: ShoppingBag,
    tone: "bg-tertiary-fixed/70 text-tertiary",
  },
  message: {
    label: "Messages",
    icon: MessageSquare,
    tone: "bg-primary-fixed text-primary",
  },
  stock: {
    label: "Stock",
    icon: Package,
    tone: "bg-secondary-fixed/80 text-secondary",
  },
  cart: {
    label: "Carts",
    icon: ShoppingCartMinus,
    tone: "bg-surface-container-high text-on-surface",
  },
};

export default function NotificationsView({
  notifications,
  serverPagination,
}: {
  notifications: AdminNotification[];
  serverPagination?: ServerPagination;
}) {
  const router = useRouter();
  const toast = useAdminToast();
  const liveNow = useLiveNow(30_000);
  const { goToPage } = useServerPagination();

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | AdminNotification["category"]
  >("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AdminNotification | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return notifications
      .filter((n) => (categoryFilter === "all" ? true : n.category === categoryFilter))
      .filter((n) =>
        needle
          ? `${n.title} ${n.description} ${CATEGORY_META[n.category].label}`
              .toLowerCase()
              .includes(needle)
          : true,
      )
      .sort((a, b) => {
        const diff = a.timestamp.localeCompare(b.timestamp);
        return sortAsc ? diff : -diff;
      });
  }, [notifications, query, categoryFilter, sortAsc]);

  async function handleRestock(notification: AdminNotification) {
    setBusyId(notification.id);
    const previousStock = notification.meta?.stock ?? 0;
    try {
      const nextStock = previousStock + 10;
      const response = await fetch(
        `/api/admin/products/${encodeURIComponent(notification.targetId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stock: nextStock }),
        },
      );
      if (!response.ok) {
        toast.error("Could not restock product.");
        return;
      }
      toast.undoable(`Added 10 units (${nextStock} in stock).`, {
        tone: "success",
        onUndo: async () => {
          await fetch(
            `/api/admin/products/${encodeURIComponent(notification.targetId)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ stock: previousStock }),
            },
          );
          toast.info(`Reverted stock to ${previousStock} units.`);
          router.refresh();
        },
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkMessageRead(notification: AdminNotification) {
    setBusyId(notification.id);
    try {
      const response = await fetch(
        `/api/admin/messages/${encodeURIComponent(notification.targetId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "read" }),
        },
      );
      if (!response.ok) {
        toast.error("Could not mark message as read.");
        return;
      }
      toast.undoable("Message marked as read.", {
        tone: "success",
        onUndo: async () => {
          await fetch(
            `/api/admin/messages/${encodeURIComponent(notification.targetId)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: "unread" }),
            },
          );
          toast.info("Message restored to unread.");
          router.refresh();
        },
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelOrder(notification: AdminNotification) {
    setBusyId(notification.id);
    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(notification.targetId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "cancelled" }),
        },
      );
      if (!response.ok) {
        toast.error("Could not cancel order.");
        return;
      }
      setCancelTarget(null);
      toast.success("Order marked as cancelled.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Review all pending orders, low-stock alerts, unread messages, and abandoned checkouts."
      />

      <FilterCard
        title="Filters"
        subtitle="Refine notifications"
        sortAsc={sortAsc}
        onToggleSort={() => setSortAsc((v) => !v)}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-3 text-outline"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notifications..."
              className="pl-9"
            />
          </div>
          <Select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(
                e.target.value as "all" | AdminNotification["category"],
              )
            }
          >
            <option value="all">All categories</option>
            <option value="order">Orders</option>
            <option value="message">Messages</option>
            <option value="stock">Stock</option>
            <option value="cart">Carts</option>
          </Select>
        </div>
      </FilterCard>

      {filtered.length === 0 ? (
        <DataTableContainer className="border border-outline-variant/60">
          <EmptyState
            icon={Bell}
            title="All caught up"
            description="No notifications match your current filters."
          />
        </DataTableContainer>
      ) : viewMode === "list" ? (
        <DataTableContainer className="border border-outline-variant/60">
          <div className="divide-y divide-outline-variant/40 bg-surface-container-lowest">
            {filtered.map((notification) => {
              const meta = CATEGORY_META[notification.category];
              const Icon = meta.icon;
              const isBusy = busyId === notification.id;

              return (
                <div
                  key={notification.id}
                  className="flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-surface-container-low/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span
                      className={`grid size-10 shrink-0 place-items-center rounded-xl ${meta.tone}`}
                    >
                      <Icon size={17} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-sm text-on-surface">
                          {notification.title}
                        </p>
                        <Pill tone="neutral">{meta.label}</Pill>
                      </div>
                      <p className="mt-0.5 text-xs text-on-surface-variant">
                        {notification.description}
                      </p>
                      <p className="mt-1 text-[11px] text-outline">
                        {relativeDate(notification.timestamp, liveNow ?? undefined)} ·{" "}
                        {formatDateTime(notification.timestamp)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {notification.category === "stock" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRestock(notification)}
                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Plus size={12} />
                        )}
                        Restock +10
                      </button>
                    ) : null}

                    {notification.category === "message" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleMarkMessageRead(notification)}
                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Check size={12} />
                        )}
                        Mark Read
                      </button>
                    ) : null}

                    {notification.category === "order" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setCancelTarget(notification)}
                        className="inline-flex items-center rounded-lg bg-secondary-fixed/70 px-3 py-1.5 text-xs font-semibold text-secondary transition-colors hover:bg-secondary-fixed disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    ) : null}

                    <Link
                      href={notification.href}
                      className="group inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                    >
                      Open
                      <ChevronRight
                        size={13}
                        className="transition-transform group-hover:translate-x-0.5"
                      />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
          {serverPagination ? (
            <Pagination
              page={serverPagination.page}
              pageSize={serverPagination.pageSize}
              totalItems={serverPagination.totalItems}
              onPageChange={goToPage}
              itemLabel="notifications"
            />
          ) : null}
        </DataTableContainer>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((notification) => {
              const meta = CATEGORY_META[notification.category];
              const Icon = meta.icon;
              const isBusy = busyId === notification.id;

              return (
                <div
                  key={notification.id}
                  className="flex flex-col justify-between rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`grid size-9 place-items-center rounded-xl ${meta.tone}`}
                      >
                        <Icon size={16} />
                      </span>
                      <span className="text-[11px] text-outline">
                        {relativeDate(notification.timestamp, liveNow ?? undefined)}
                      </span>
                    </div>
                    <p className="mt-3 font-semibold text-sm text-on-surface">
                      {notification.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                      {notification.description}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/40 pt-3">
                    {notification.category === "stock" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRestock(notification)}
                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-on-primary hover:bg-primary-container disabled:opacity-50"
                      >
                        <Plus size={12} />
                        Restock +10
                      </button>
                    ) : notification.category === "message" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleMarkMessageRead(notification)}
                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-on-primary hover:bg-primary-container disabled:opacity-50"
                      >
                        <Check size={12} />
                        Mark Read
                      </button>
                    ) : (
                      <Pill tone="neutral">{meta.label}</Pill>
                    )}

                    <Link
                      href={notification.href}
                      className="group inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Open
                      <ChevronRight
                        size={13}
                        className="transition-transform group-hover:translate-x-0.5"
                      />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
          {serverPagination && serverPagination.totalPages > 1 ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest">
              <Pagination
                page={serverPagination.page}
                pageSize={serverPagination.pageSize}
                totalItems={serverPagination.totalItems}
                onPageChange={goToPage}
                itemLabel="notifications"
              />
            </div>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) void handleCancelOrder(cancelTarget);
        }}
        title="Cancel Pending Order"
        description={
          cancelTarget ? (
            <>
              Are you sure you want to cancel{" "}
              <strong className="text-on-surface">
                {cancelTarget.meta?.reference ?? cancelTarget.title}
              </strong>
              ?
            </>
          ) : null
        }
        confirmLabel={busyId ? "Cancelling…" : "Yes, Cancel Order"}
        busy={Boolean(busyId)}
      />
    </>
  );
}
