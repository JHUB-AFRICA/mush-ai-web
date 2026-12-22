"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  MoreHorizontal,
  Search,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { formatKsh, formatNumber } from "@/lib/format";
import { formatDateTime, relativeDate } from "@/lib/admin/format";
import type { ServerPagination } from "@/lib/admin/pagination";
import { adminMpesaCodeSchema } from "@/lib/schemas";
import type {
  AdminView,
  OrderFulfilmentStatus,
  OrderStatus,
} from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import { useServerPagination } from "./useServerPagination";
import DateRangeFilter, {
  isoToEatDateKey,
  type DateRangeValue,
} from "./DateRangeFilter";
import {
  Button,
  ConfirmDialog,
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

const statusTone = {
  pending: "warning",
  paid: "forest",
  failed: "danger",
  cancelled: "neutral",
} as const;

const ORDERS_PAGE_SIZE = 10;

function hasMeaningfulUpdate(createdAt: string, updatedAt?: string): boolean {
  if (!updatedAt || updatedAt === createdAt) return false;
  const createdMs = new Date(createdAt).getTime();
  const updatedMs = new Date(updatedAt).getTime();
  return Number.isFinite(createdMs) && Number.isFinite(updatedMs) && updatedMs - createdMs >= 120_000;
}

export default function OrdersView({
  data,
  serverPagination,
}: {
  data: AdminView;
  serverPagination?: ServerPagination;
}) {
  const router = useRouter();
  const toast = useAdminToast();
  const { goToPage } = useServerPagination();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | OrderStatus>("all");
  const [fulfilmentTab, setFulfilmentTab] = useState<"all" | "pending_delivery" | "pending_pickup" | "completed">("all");
  const [dateRange, setDateRange] = useState<DateRangeValue>({ mode: "all" });
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [txCodeInput, setTxCodeInput] = useState("");
  const [txError, setTxError] = useState<string | null>(null);
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    id: string;
    reference: string;
    nextStatus: OrderStatus;
  } | null>(null);
  const [updating, startUpdating] = useTransition();
  const liveNow = useLiveNow(30_000);

  // Auto-sync live order list & timestamps every 30s while tab is active
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [router]);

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
        if (dateRange.mode === "all") return true;
        if (dateRange.mode === "custom") {
          const orderDay = isoToEatDateKey(order.createdAt);
          if (!orderDay) return false;
          return orderDay >= dateRange.from && orderDay <= dateRange.to;
        }
        if (now === 0) return true;
        const orderTime = new Date(order.createdAt).getTime();
        const diff = now - orderTime;
        if (dateRange.mode === "today") return diff <= oneDay;
        if (dateRange.mode === "week") return diff <= sevenDays;
        if (dateRange.mode === "month") return diff <= thirtyDays;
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
  }, [data.orders, query, status, fulfilmentTab, dateRange, sortAsc, liveNow]);

  const totalPages = serverPagination
    ? serverPagination.totalPages
    : Math.max(1, Math.ceil(orders.length / ORDERS_PAGE_SIZE));
  const safePage = serverPagination ? serverPagination.page : Math.min(page, totalPages);
  const pagedOrders = serverPagination
    ? orders
    : orders.slice(
        (safePage - 1) * ORDERS_PAGE_SIZE,
        safePage * ORDERS_PAGE_SIZE,
      );

  const selected = data.orders.find((order) => order.id === selectedId) ?? null;

  function openOrderModal(orderId: string) {
    setSelectedId(orderId);
    setTxCodeInput("");
    setTxError(null);
  }

  function updateFulfilmentStatus(
    id: string,
    nextFulfilment: OrderFulfilmentStatus,
  ) {
    const existing = data.orders.find((order) => order.id === id);
    const orderRef = existing?.reference ?? "Order";
    const previousFulfilment: OrderFulfilmentStatus =
      existing?.fulfilmentStatus ?? "not_picked_up";
    startUpdating(async () => {
      const response = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fulfilmentStatus: nextFulfilment }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(body?.error ?? "Could not update pickup status.");
        return;
      }
      toast.undoable(
        `${orderRef} marked as ${
          nextFulfilment === "picked_up" ? "Picked up" : "Not picked up"
        }.`,
        {
          tone: "success",
          onUndo: async () => {
            await fetch(`/api/admin/orders/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ fulfilmentStatus: previousFulfilment }),
            });
            toast.info(`Reverted ${orderRef} pickup status.`);
            router.refresh();
          },
        },
      );
      router.refresh();
    });
  }

  function verifyPaymentWithCode(id: string) {
    const parsed = adminMpesaCodeSchema.safeParse({ transactionCode: txCodeInput });
    if (!parsed.success) {
      setTxError(
        parsed.error.issues[0]?.message ??
          "Enter the M-Pesa transaction code to verify payment.",
      );
      return;
    }
    const code = parsed.data.transactionCode;
    setTxError(null);
    const orderRef =
      data.orders.find((order) => order.id === id)?.reference ?? "Order";
    startUpdating(async () => {
      const response = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "paid", transactionCode: code }),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        const message =
          body?.error ?? "Could not verify the transaction code.";
        setTxError(message);
        toast.error(message);
        return;
      }
      setTxCodeInput("");
      setTxError(null);
      toast.success(`${orderRef} verified as Paid (${code.toUpperCase()}).`);
      router.refresh();
    });
  }

  function updateStatus(id: string, nextStatus: OrderStatus) {
    const existing = data.orders.find((order) => order.id === id);
    const orderRef = existing?.reference ?? "Order";
    const previousStatus = existing?.status;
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
      if (previousStatus && previousStatus !== nextStatus && nextStatus !== "paid") {
        toast.undoable(`${orderRef} updated to ${nextStatus}.`, {
          tone: nextStatus === "cancelled" ? "warning" : "success",
          onUndo: async () => {
            await fetch(`/api/admin/orders/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: previousStatus }),
            });
            toast.info(`Reverted ${orderRef} back to ${previousStatus}.`);
            router.refresh();
          },
        });
      } else {
        toast.success(`${orderRef} updated to ${nextStatus}.`);
      }
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader
        title="Orders"
        description="Track orders, verify payment statuses, and manage fulfilment workflows."
        actions={
          <div className="flex items-center gap-2 text-sm text-outline">
            <ShoppingBag size={16} className="text-primary" />
            <span className="font-medium text-on-surface">
              {formatNumber(data.orders.length)} total orders
            </span>
          </div>
        }
      />

      <FilterCard
        title="Filter Orders"
        subtitle="Search and refine orders"
        sortAsc={sortAsc}
        onToggleSort={() => setSortAsc(!sortAsc)}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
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
            <DateRangeFilter
              value={dateRange}
              onChange={(next) => {
                setDateRange(next);
                setPage(1);
              }}
            />
            <p className="mt-1 text-label-sm text-outline">
              Filter by date or custom range
            </p>
          </div>
        </div>
      </FilterCard>

      {/* Orders Table or Floating Grid */}
      {orders.length === 0 ? (
        <div className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.06)]">
          <EmptyState
            icon={ShoppingBag}
            title="No orders found"
            description="Try a different search term or status filter."
          />
        </div>
      ) : viewMode === "list" ? (
        <div className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.06)]">
          <div className="admin-sticky-table">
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
                {pagedOrders.map((order) => (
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
                      <div className="leading-snug">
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
                        <p
                          className={`mt-0.5 text-[11px] font-medium ${
                            order.fulfilmentStatus === "picked_up"
                              ? "text-primary"
                              : "text-outline"
                          }`}
                        >
                          {order.fulfilmentStatus === "picked_up"
                            ? "Picked up"
                            : "Not picked up"}
                        </p>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-xs">
                      <Tooltip
                        content={`Placed ${formatDateTime(order.createdAt)}${
                          hasMeaningfulUpdate(order.createdAt, order.updatedAt)
                            ? ` · Updated ${formatDateTime(order.updatedAt)}`
                            : ""
                        }`}
                      >
                        <span className="font-medium text-on-surface-variant">
                          {relativeDate(order.createdAt, liveNow ?? undefined)}
                        </span>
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
                          onClick={() => openOrderModal(order.id)}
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
          <Pagination
            page={safePage}
            pageSize={serverPagination?.pageSize ?? ORDERS_PAGE_SIZE}
            totalItems={serverPagination?.totalItems ?? orders.length}
            onPageChange={(next) => (serverPagination ? goToPage(next) : setPage(next))}
            itemLabel="orders"
          />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pagedOrders.map((order) => (
              <div
                key={order.id}
                onClick={() => setSelectedId(order.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedId(order.id);
                  }
                }}
                className="group cursor-pointer rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 transition-all hover:border-primary/40 hover:shadow-[0_6px_22px_rgba(5,45,22,0.07)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-primary">
                    {order.reference}
                  </span>
                  <Pill tone={statusTone[order.status]}>{order.status}</Pill>
                </div>
                <p className="mt-2 font-semibold text-sm text-on-surface group-hover:text-primary">
                  {order.customerName}
                </p>
                <p className="truncate text-xs text-outline">
                  {order.pickupOption === "jkuat"
                    ? "JKUAT Pickup"
                    : `Delivery · ${order.town || order.county}`}
                </p>
                <p className="mt-2 line-clamp-1 text-xs text-on-surface-variant">
                  {order.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-outline-variant/40 pt-3">
                  <span className="text-xs text-outline">
                    {relativeDate(order.createdAt, liveNow ?? undefined)}
                  </span>
                  <span className="font-semibold text-sm tabular-nums text-primary">
                    {formatKsh(order.total)}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {totalPages > 1 ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest">
              <Pagination
                page={safePage}
                pageSize={serverPagination?.pageSize ?? ORDERS_PAGE_SIZE}
                totalItems={serverPagination?.totalItems ?? orders.length}
                onPageChange={(next) => (serverPagination ? goToPage(next) : setPage(next))}
                itemLabel="orders"
              />
            </div>
          ) : null}
        </>
      )}

      {/* Order Details Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => {
          setSelectedId(null);
          setTxCodeInput("");
          setTxError(null);
        }}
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
                {hasMeaningfulUpdate(selected.createdAt, selected.updatedAt) ? (
                  <p className="text-xs text-outline">
                    Last updated {relativeDate(selected.updatedAt, liveNow ?? undefined)} ·{" "}
                    {formatDateTime(selected.updatedAt)}
                  </p>
                ) : null}
                {selected.paidAt ? (
                  <p className="text-xs font-medium text-primary">
                    Paid {relativeDate(selected.paidAt, liveNow ?? undefined)} ·{" "}
                    {formatDateTime(selected.paidAt)}
                  </p>
                ) : null}
                {selected.fulfilmentStatus === "picked_up" && selected.pickedUpAt ? (
                  <p className="text-xs font-medium text-primary">
                    Picked up {relativeDate(selected.pickedUpAt, liveNow ?? undefined)} ·{" "}
                    {formatDateTime(selected.pickedUpAt)}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-body-sm text-on-surface-variant">Order status:</span>
                <Select
                  value={selected.fulfilmentStatus ?? "not_picked_up"}
                  disabled={updating}
                  onChange={(e) =>
                    updateFulfilmentStatus(
                      selected.id,
                      e.target.value as OrderFulfilmentStatus,
                    )
                  }
                  className="w-40 h-9 text-label-sm"
                >
                  <option value="not_picked_up">Not picked up</option>
                  <option value="picked_up">Picked up</option>
                </Select>
              </div>
            </div>

            {/* Payment Verification Status (Locked when Paid; Requires Transaction Code otherwise) */}
            {selected.status === "paid" ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary-fixed/35 px-4 py-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={16} className="shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold text-on-surface">
                      Payment confirmed &amp; locked
                    </p>
                    <p className="text-on-surface-variant">
                      Transaction code:{" "}
                      <span className="font-mono font-semibold text-primary">
                        {selected.mpesaReceiptNumber ||
                          selected.paymentReference ||
                          "Verified"}
                      </span>
                    </p>
                  </div>
                </div>
                <Pill tone="forest">Paid</Pill>
              </div>
            ) : (
              <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={16} className="text-primary" />
                    <p className="text-xs font-semibold text-on-surface">
                      Verify Payment with M-Pesa Transaction Code
                    </p>
                  </div>
                  <Pill tone={statusTone[selected.status]}>{selected.status}</Pill>
                </div>
                <p className="text-xs text-on-surface-variant">
                  Payment status cannot be changed manually without verifying the
                  customer&apos;s M-Pesa transaction code.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    type="text"
                    value={txCodeInput}
                    disabled={updating}
                    onChange={(e) => {
                      setTxCodeInput(e.target.value);
                      if (txError) setTxError(null);
                    }}
                    placeholder="e.g. SJL8K4P9QW"
                    className="font-mono uppercase sm:flex-1"
                  />
                  <Button
                    type="button"
                    variant="primary"
                    disabled={updating || !txCodeInput.trim()}
                    onClick={() => verifyPaymentWithCode(selected.id)}
                    className="shrink-0 cursor-pointer"
                  >
                    {updating ? "Verifying…" : "Verify & Mark Paid"}
                  </Button>
                </div>
                {txError ? (
                  <p className="text-xs font-medium text-secondary">{txError}</p>
                ) : null}
                {selected.status === "pending" ? (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() =>
                        setPendingStatusChange({
                          id: selected.id,
                          reference: selected.reference,
                          nextStatus: "cancelled",
                        })
                      }
                      className="cursor-pointer text-xs font-semibold text-secondary hover:underline disabled:opacity-50"
                    >
                      Cancel unpaid order
                    </button>
                  </div>
                ) : null}
              </div>
            )}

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
              <Link
                href={`/orders/${selected.id}/receipt`}
                target="_blank"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
              >
                View receipt
                <ExternalLink size={13} />
              </Link>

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
