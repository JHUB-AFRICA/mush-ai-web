"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock3,
  ExternalLink,
  MessageCircle,
  MoreHorizontal,
  RefreshCw,
  Search,
  ShoppingBag,
} from "lucide-react";
import { formatKsh, formatNumber } from "@/lib/format";
import { formatDateTime, formatEatClock, relativeDate } from "@/lib/admin/format";
import {
  buildOrderReceiptWhatsAppMessage,
  buildOrderReceiptWhatsAppUrl,
} from "@/lib/whatsapp";
import type { AdminView, OrderStatus } from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FilterCard,
  Input,
  Modal,
  PageHeader,
  Pill,
  Select,
  Tooltip,
} from "./ui";
import { useLiveNow } from "./useLiveNow";

const statusTone = {
  pending: "warning",
  paid: "forest",
  failed: "danger",
  cancelled: "neutral",
} as const;

export default function OrdersView({ data }: { data: AdminView }) {
  const router = useRouter();
  const toast = useAdminToast();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | OrderStatus>("all");
  const [fulfilmentTab, setFulfilmentTab] = useState<"all" | "pending_delivery" | "pending_pickup" | "completed">("all");
  const [dateFilter, setDateFilter] = useState<"all" | "today" | "week" | "month">("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    id: string;
    reference: string;
    nextStatus: OrderStatus;
  } | null>(null);
  const [updating, startUpdating] = useTransition();
  const [syncing, startSyncing] = useTransition();
  const [appOrigin, setAppOrigin] = useState("https://smartmushroom.co.ke");
  const liveNow = useLiveNow(15_000);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      queueMicrotask(() => setAppOrigin(window.location.origin));
    }
  }, []);

  // Auto-sync live order list & timestamps every 30s while tab is active
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [router]);

  function handleManualSync() {
    startSyncing(() => {
      router.refresh();
    });
  }

  // Sync deep-link filters & direct order inspection from Dashboard (?status=, ?fulfilment=, ?order=)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const statusParam = params.get("status");
    const fulfilmentParam = params.get("fulfilment");
    const orderParam = params.get("order");
    queueMicrotask(() => {
      if (
        statusParam === "pending" ||
        statusParam === "paid" ||
        statusParam === "failed" ||
        statusParam === "cancelled"
      ) {
        setStatus(statusParam);
      }
      if (
        fulfilmentParam === "pending_delivery" ||
        fulfilmentParam === "pending_pickup" ||
        fulfilmentParam === "completed"
      ) {
        setFulfilmentTab(fulfilmentParam);
      }
      if (orderParam && data.orders.some((o) => o.id === orderParam)) {
        setSelectedId(orderParam);
      }
    });
  }, [data.orders]);

  const orders = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const now = liveNow ?? 0;
    const oneDay = 24 * 60 * 60 * 1000;
    const sevenDays = 7 * oneDay;
    const thirtyDays = 30 * oneDay;

    return [...data.orders]
      .filter((order) => status === "all" || order.status === status)
      .filter((order) => {
        if (fulfilmentTab === "all") return true;
        if (fulfilmentTab === "pending_delivery") {
          return order.pickupOption === "delivery" && order.status !== "failed" && order.status !== "cancelled";
        }
        if (fulfilmentTab === "pending_pickup") {
          return order.pickupOption === "jkuat" && order.status !== "failed" && order.status !== "cancelled";
        }
        if (fulfilmentTab === "completed") {
          return order.status === "paid";
        }
        return true;
      })
      .filter((order) => {
        if (dateFilter === "all" || now === 0) return true;
        const orderTime = new Date(order.createdAt).getTime();
        const diff = now - orderTime;
        if (dateFilter === "today") return diff <= oneDay;
        if (dateFilter === "week") return diff <= sevenDays;
        if (dateFilter === "month") return diff <= thirtyDays;
        return true;
      })
      .filter((order) => {
        if (!needle) return true;
        return [
          order.reference,
          order.customerName,
          order.email,
          order.phone,
        ].some((value) => value.toLowerCase().includes(needle));
      })
      .sort((a, b) => {
        const diff = a.createdAt.localeCompare(b.createdAt);
        return sortAsc ? diff : -diff;
      });
  }, [data.orders, query, status, fulfilmentTab, dateFilter, sortAsc, liveNow]);

  const selected = data.orders.find((order) => order.id === selectedId) ?? null;

  function updateStatus(id: string, nextStatus: OrderStatus) {
    const orderRef =
      data.orders.find((order) => order.id === id)?.reference ?? "Order";
    startUpdating(async () => {
      const response = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(body?.error ?? "Could not update the order.");
        return;
      }
      toast.success(`${orderRef} updated to ${nextStatus}.`);
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader
        title="Orders"
        description="Track orders, verify payment statuses, and manage fulfilment workflows."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <Tooltip content="Live EAT time sync — click to refresh orders now">
              <button
                type="button"
                onClick={handleManualSync}
                disabled={syncing}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-outline-variant/60 bg-surface-container-lowest px-3.5 py-1.5 text-xs font-semibold text-on-surface-variant shadow-2xs transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60"
              >
                <Clock3 size={14} className="text-primary" />
                <span className="tabular-nums">
                  {liveNow ? `${formatEatClock(liveNow)} EAT` : "Live sync"}
                </span>
                <RefreshCw
                  size={13}
                  className={syncing ? "animate-spin text-primary" : "text-outline"}
                />
              </button>
            </Tooltip>
            <div className="flex items-center gap-2 text-sm text-outline">
              <ShoppingBag size={16} className="text-primary" />
              <span className="font-medium text-on-surface">
                {formatNumber(data.orders.length)} total orders
              </span>
            </div>
          </div>
        }
      />

      <FilterCard
        title="Filter Orders"
        subtitle="Search and refine orders"
        sortAsc={sortAsc}
        onToggleSort={() => setSortAsc(!sortAsc)}
      >
        {/* Fulfilment Category Filter Tabs inside FilterCard (Clean, unified design without emojis) */}
        <div className="flex flex-wrap gap-2 pb-2">
          {[
            { id: "all", label: "All Orders", count: data.orders.length },
            {
              id: "pending_delivery",
              label: "Pending Delivery",
              count: data.orders.filter((o) => o.pickupOption === "delivery" && o.status !== "failed" && o.status !== "cancelled").length,
            },
            {
              id: "pending_pickup",
              label: "Pending JKUAT Pickup",
              count: data.orders.filter((o) => o.pickupOption === "jkuat" && o.status !== "failed" && o.status !== "cancelled").length,
            },
            {
              id: "completed",
              label: "Paid & Fulfilled",
              count: data.orders.filter((o) => o.status === "paid").length,
            },
          ].map((tab) => {
            const active = fulfilmentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFulfilmentTab(tab.id as typeof fulfilmentTab)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "bg-primary text-on-primary shadow-xs"
                    : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? "bg-white/20 text-on-primary" : "bg-surface-container-high text-on-surface"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-3 pt-2">
          <div>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-outline" />
              <Input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search reference, customer, phone..."
                className="pl-9"
              />
            </div>
            <p className="mt-1 text-label-sm text-outline">
              Reference code or buyer details
            </p>
          </div>

          <div>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as "all" | OrderStatus)}
            >
              <option value="all">All payment statuses</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
            <p className="mt-1 text-label-sm text-outline">
              Filter by payment status
            </p>
          </div>

          <div>
            <Select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as typeof dateFilter)}
            >
              <option value="all">All dates</option>
              <option value="today">Today</option>
              <option value="week">Past 7 days</option>
              <option value="month">Past 30 days</option>
            </Select>
            <p className="mt-1 text-label-sm text-outline">
              Filter by placement date
            </p>
          </div>
        </div>
      </FilterCard>

      {/* Orders Table */}
      <div className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.06)]">
        {orders.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No orders found"
            description="Try a different search term or status filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-surface-container-low text-label-sm font-semibold uppercase tracking-wider text-outline">
                <tr>
                  <th className="px-6 py-4">ORDER</th>
                  <th className="px-6 py-4">CUSTOMER</th>
                  <th className="px-6 py-4 text-center">FULFILMENT</th>
                  <th className="px-6 py-4">PLACED</th>
                  <th className="px-6 py-4">ITEMS</th>
                  <th className="px-6 py-4 text-center">STATUS</th>
                  <th className="px-6 py-4 text-right">TOTAL (KSh)</th>
                  <th className="px-6 py-4 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition-all duration-150 hover:bg-surface-container-low/50"
                  >
                    <td className="whitespace-nowrap px-6 py-4 font-semibold text-primary">
                      {order.reference}
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-semibold text-on-surface">{order.customerName}</p>
                      <p className="text-xs text-outline">{order.phone || order.email}</p>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-center align-middle">
                      {order.pickupOption === "jkuat" ? (
                        <Tooltip content="Pick up at JKUAT Mushroom Lab">
                          <span className="whitespace-nowrap text-xs font-semibold text-secondary">
                            Lab Pickup
                          </span>
                        </Tooltip>
                      ) : (
                        <Tooltip content={`Delivery to ${order.town}, ${order.county}`}>
                          <span className="whitespace-nowrap text-xs font-semibold text-on-surface-variant">
                            {order.town ? `Delivery (${order.town})` : "Delivery"}
                          </span>
                        </Tooltip>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-xs">
                      <Tooltip
                        content={`Placed ${formatDateTime(order.createdAt)}${
                          order.updatedAt && order.updatedAt !== order.createdAt
                            ? ` · Updated ${formatDateTime(order.updatedAt)}`
                            : ""
                        }`}
                      >
                        <div className="leading-snug">
                          <p className="font-medium text-on-surface-variant">
                            {relativeDate(order.createdAt, liveNow ?? undefined)}
                          </p>
                          {order.updatedAt && order.updatedAt !== order.createdAt ? (
                            <p className="text-[11px] text-outline">
                              Updated {relativeDate(order.updatedAt, liveNow ?? undefined)}
                            </p>
                          ) : null}
                        </div>
                      </Tooltip>
                    </td>
                    <td className="px-6 py-4 text-xs text-on-surface-variant">
                      <p className="font-medium text-on-surface">
                        {order.items.map((i) => i.name).join(", ")}
                      </p>
                      <p className="text-outline">
                        {formatNumber(order.items.reduce((acc, i) => acc + i.quantity, 0))} unit(s)
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-center align-middle">
                      <Pill tone={statusTone[order.status]} className="justify-center">
                        {order.status}
                      </Pill>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right font-semibold tabular-nums text-on-surface">
                      {formatNumber(order.total)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Tooltip content="View order details & status">
                        <button
                          type="button"
                          aria-label={`View details for order ${order.reference}`}
                          onClick={() => setSelectedId(order.id)}
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                        >
                          <MoreHorizontal size={18} />
                        </button>
                      </Tooltip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Details Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? `Order ${selected.reference}` : "Order details"}
        width="max-w-2xl"
      >
        {selected ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant/60 pb-4">
              <div className="space-y-1">
                <p className="text-label-sm text-outline">Placed on</p>
                <p className="font-label-md font-semibold text-on-surface">
                  {formatDateTime(selected.createdAt)}{" "}
                  <span className="font-normal text-outline">
                    ({relativeDate(selected.createdAt, liveNow ?? undefined)})
                  </span>
                </p>
                {selected.updatedAt && selected.updatedAt !== selected.createdAt ? (
                  <p className="text-xs text-outline">
                    Last updated {relativeDate(selected.updatedAt, liveNow ?? undefined)} ·{" "}
                    {formatDateTime(selected.updatedAt)}
                  </p>
                ) : null}
                {selected.paidAt ? (
                  <p className="text-xs font-medium text-emerald-700">
                    Paid {relativeDate(selected.paidAt, liveNow ?? undefined)} ·{" "}
                    {formatDateTime(selected.paidAt)}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-body-sm text-on-surface-variant">Change status:</span>
                <Select
                  value={selected.status}
                  disabled={updating}
                  onChange={(e) => {
                    const nextStatus = e.target.value as OrderStatus;
                    if (
                      (nextStatus === "cancelled" || nextStatus === "failed") &&
                      selected.status !== nextStatus
                    ) {
                      setPendingStatusChange({
                        id: selected.id,
                        reference: selected.reference,
                        nextStatus,
                      });
                      return;
                    }
                    updateStatus(selected.id, nextStatus);
                  }}
                  className="w-36 h-9 text-label-sm"
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="failed">Failed</option>
                  <option value="cancelled">Cancelled</option>
                </Select>
              </div>
            </div>

            {/* Customer Details */}
            <div className="grid gap-3 rounded-lg border border-outline-variant/60 bg-surface-container-low p-4 text-body-sm sm:grid-cols-2">
              <div>
                <p className="text-label-sm font-semibold uppercase tracking-wider text-outline">
                  CUSTOMER
                </p>
                <p className="mt-1 font-semibold text-on-surface">{selected.customerName}</p>
                <p className="text-on-surface-variant">{selected.email}</p>
                <p className="text-on-surface-variant">{selected.phone}</p>
              </div>
              <div>
                <p className="text-label-sm font-semibold uppercase tracking-wider text-outline">
                  DELIVERY / COLLECTION
                </p>
                <p className="mt-1 capitalize text-on-surface">
                  {selected.pickupOption === "jkuat" ? "Pickup at JKUAT" : "Delivery"}
                </p>
                <p className="text-on-surface-variant">
                  {selected.town}, {selected.county}
                </p>
                <p className="text-on-surface-variant">{selected.address}</p>
              </div>
            </div>

            {/* Items Table */}
            <div>
              <p className="mb-2 text-label-sm font-semibold uppercase tracking-wider text-outline">
                ORDER ITEMS
              </p>
              <div className="overflow-hidden rounded-lg border border-outline-variant/60">
                <table className="w-full text-left text-body-sm">
                  <thead className="border-b border-outline-variant/60 bg-surface-container-low text-label-sm font-semibold uppercase tracking-wider text-outline">
                    <tr>
                      <th className="px-4 py-2">Item</th>
                      <th className="px-4 py-2 text-center">Qty</th>
                      <th className="px-4 py-2 text-right">Unit Price (KSh)</th>
                      <th className="px-4 py-2 text-right">Total (KSh)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/50">
                    {selected.items.map((item) => (
                      <tr key={item.productId}>
                        <td className="px-4 py-2.5 font-medium text-on-surface">
                          {item.name}
                        </td>
                        <td className="px-4 py-2.5 text-center tabular-nums text-on-surface-variant">
                          {formatNumber(item.quantity)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-on-surface-variant">
                          {formatNumber(item.unitPrice)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-label-md tabular-nums text-on-surface">
                          {formatNumber(item.lineTotal)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-surface-container-low font-semibold text-on-surface">
                      <td colSpan={3} className="px-4 py-3 text-right">
                        Total Amount:
                      </td>
                      <td className="px-4 py-3 text-right text-label-lg font-bold text-primary">
                        {formatKsh(selected.total)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-outline-variant/60 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const receiptUrl = `${appOrigin}/orders/${selected.id}/receipt`;
                  const waHref = buildOrderReceiptWhatsAppUrl(
                    selected.phone,
                    buildOrderReceiptWhatsAppMessage(selected, receiptUrl),
                  );
                  return waHref ? (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        toast.info(
                          `Opened WhatsApp receipt for ${selected.customerName}.`,
                        )
                      }
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary-container"
                    >
                      <MessageCircle size={15} />
                      Send receipt on WhatsApp
                    </a>
                  ) : null;
                })()}
                <Link
                  href={`/orders/${selected.id}/receipt`}
                  target="_blank"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
                >
                  View receipt
                  <ExternalLink size={13} />
                </Link>
              </div>

              <Button variant="secondary" onClick={() => setSelectedId(null)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Confirm Destructive Status Change (Cancelled / Failed) */}
      <ConfirmDialog
        open={Boolean(pendingStatusChange)}
        onClose={() => setPendingStatusChange(null)}
        onConfirm={() => {
          if (pendingStatusChange) {
            updateStatus(pendingStatusChange.id, pendingStatusChange.nextStatus);
            setPendingStatusChange(null);
          }
        }}
        title={
          pendingStatusChange?.nextStatus === "cancelled"
            ? "Cancel Order"
            : "Mark Order as Failed"
        }
        description={
          pendingStatusChange ? (
            <>
              Are you sure you want to mark order{" "}
              <strong className="text-on-surface">
                {pendingStatusChange.reference}
              </strong>{" "}
              as{" "}
              <strong className="text-on-surface">
                {pendingStatusChange.nextStatus}
              </strong>
              ? This will remove it from active fulfilment queues.
            </>
          ) : null
        }
        confirmLabel={
          pendingStatusChange?.nextStatus === "cancelled"
            ? "Yes, Cancel Order"
            : "Yes, Mark Failed"
        }
        busy={updating}
      />
    </>
  );
}
