"use client";

import { useMemo, useState } from "react";
import {
  ChevronRight,
  Clock3,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  ShoppingCartMinus,
} from "lucide-react";
import { formatKsh, formatNumber } from "@/lib/format";
import { formatDateTime, relativeDate } from "@/lib/admin/format";
import type { ServerPagination } from "@/lib/admin/pagination";
import type { AdminOrder, AdminView } from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import { Card, EmptyState, FilterCard, Input, Modal, PageHeader, Pagination, Pill, StatCard, Tooltip } from "./ui";
import { useLiveNow } from "./useLiveNow";
import { useServerPagination } from "./useServerPagination";

export default function AbandonedCartsView({
  data,
  serverPagination,
}: {
  data: AdminView;
  serverPagination?: ServerPagination;
}) {
  const toast = useAdminToast();
  const { goToPage } = useServerPagination();
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [selectedCart, setSelectedCart] = useState<AdminOrder | null>(null);
  const [sendingChannel, setSendingChannel] = useState<string | null>(null);
  const liveNow = useLiveNow(30_000);

  async function sendRecovery(
    cart: AdminOrder,
    channels: Array<"email" | "whatsapp">,
  ) {
    const key = channels.join("+");
    setSendingChannel(key);
    try {
      const response = await fetch(`/api/admin/abandoned-carts/${cart.id}/recover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channels }),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
        result?: {
          email?: { sent?: boolean; skipped?: boolean; error?: string };
          whatsapp?: { sent?: boolean; skipped?: boolean; error?: string; status?: string };
        };
      } | null;

      if (!response.ok) {
        toast.error(body?.error ?? "Could not send recovery message.");
        return;
      }

      const emailRes = body?.result?.email;
      const waRes = body?.result?.whatsapp;

      if (emailRes) {
        if (emailRes.sent) toast.success(`Recovery email sent to ${cart.email}.`);
        else if (emailRes.skipped) toast.info("Email skipped (SMTP not configured).");
        else toast.error(`Email error: ${emailRes.error ?? "Failed"}`);
      }
      if (waRes) {
        if (waRes.sent) toast.success(`Recovery WhatsApp sent to ${cart.phone}.`);
        else if (waRes.skipped) toast.info(waRes.status || "WhatsApp skipped (API not configured).");
        else toast.error(`WhatsApp error: ${waRes.error ?? "Failed"}`);
      }
    } finally {
      setSendingChannel(null);
    }
  }

  // Filter for pending orders that have not converted to paid
  const abandonedCarts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.orders
      .filter((o) => o.status === "pending" || o.status === "failed")
      .filter((o) => {
        if (!needle) return true;
        return (
          o.customerName.toLowerCase().includes(needle) ||
          o.email.toLowerCase().includes(needle) ||
          o.phone.toLowerCase().includes(needle) ||
          o.reference.toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.orders, query]);

  const potentialRevenue = abandonedCarts.reduce((acc, c) => acc + c.total, 0);

  return (
    <>
      <PageHeader
        title="Abandoned Carts"
        description="Customers who initiated checkout or selected items without completing payment."
      />

      {/* Overview Metric Cards */}
      <div className="grid gap-5 sm:grid-cols-3 mb-6">
        <StatCard
          label="Unfinished checkouts"
          value={formatNumber(abandonedCarts.length)}
          hint="Customers awaiting recovery"
          icon={ShoppingCartMinus}
          tone="warning"
        />
        <StatCard
          label="Recoverable Revenue"
          value={formatKsh(potentialRevenue)}
          hint="Total value of idle baskets"
          icon={Clock3}
          tone="forest"
        />
        <StatCard
          label="Average Abandoned Cart"
          value={formatKsh(abandonedCarts.length ? Math.round(potentialRevenue / abandonedCarts.length) : 0)}
          hint="Per drop-off session"
          icon={RefreshCw}
          tone="ember"
        />
      </div>

      <FilterCard
        title="Filter Abandoned Carts"
        subtitle="Search by buyer name, email, or telephone number"
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      >
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-3 text-outline" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search buyer name, email, phone..."
            className="pl-9"
          />
        </div>
      </FilterCard>

      {/* Abandoned Carts Table or Floating Grid */}
      {abandonedCarts.length === 0 ? (
        <Card className="overflow-hidden">
          <EmptyState
            title="No abandoned carts found"
            description="All active checkout sessions have been converted or cleared."
            icon={ShoppingCartMinus}
          />
        </Card>
      ) : viewMode === "list" ? (
        <Card className="overflow-hidden">
          <div className="admin-sticky-table">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-low text-label-sm font-semibold uppercase tracking-wider text-outline">
                <tr>
                  <th className="px-6 py-4">Reference</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Items in Cart</th>
                  <th className="px-6 py-4 text-right">Total Value (KSh)</th>
                  <th className="px-6 py-4">Drop-off Time</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30 bg-surface-container-lowest">
                {abandonedCarts.map((cart) => (
                  <tr
                    key={cart.id}
                    onClick={() => setSelectedCart(cart)}
                    className="group cursor-pointer transition-all duration-150 hover:bg-surface-container-low/60"
                  >
                    <td className="whitespace-nowrap px-6 py-4 font-mono font-semibold text-primary">
                      {cart.reference}
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-semibold text-on-surface group-hover:text-primary transition-colors">
                        {cart.customerName}
                      </p>
                      <p className="text-xs text-outline">{cart.email || cart.phone}</p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-medium text-on-surface">
                        {cart.items.map((i) => `${i.name} (x${i.quantity})`).join(", ")}
                      </p>
                      <p className="text-xs text-outline">{cart.items.length} unique item(s)</p>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right font-semibold tabular-nums text-primary">
                      {formatNumber(cart.total)}
                    </td>
                    <td className="px-6 py-4 text-xs text-on-surface-variant">
                      <p>{relativeDate(cart.createdAt, liveNow ?? undefined)}</p>
                      <p className="text-outline">{formatDateTime(cart.createdAt)}</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Tooltip content="Inspect cart & follow up">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-outline group-hover:text-primary transition-colors">
                          View <ChevronRight size={14} />
                        </span>
                      </Tooltip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {serverPagination ? (
            <Pagination
              page={serverPagination.page}
              pageSize={serverPagination.pageSize}
              totalItems={serverPagination.totalItems}
              onPageChange={goToPage}
              itemLabel="abandoned carts"
            />
          ) : null}
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {abandonedCarts.map((cart) => (
              <div
                key={cart.id}
                onClick={() => setSelectedCart(cart)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedCart(cart);
                  }
                }}
                className="group cursor-pointer rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 transition-all hover:border-primary/40 hover:shadow-[0_6px_22px_rgba(5,45,22,0.07)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-primary">
                    {cart.reference}
                  </span>
                  <Pill tone="warning">Pending</Pill>
                </div>
                <p className="mt-2 font-semibold text-sm text-on-surface group-hover:text-primary">
                  {cart.customerName}
                </p>
                <p className="truncate text-xs text-outline">
                  {cart.email || cart.phone}
                </p>
                <p className="mt-2 line-clamp-2 text-xs text-on-surface-variant">
                  {cart.items.map((i) => `${i.name} (x${i.quantity})`).join(", ")}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-outline-variant/40 pt-3">
                  <span className="text-xs text-outline">
                    {relativeDate(cart.createdAt, liveNow ?? undefined)}
                  </span>
                  <span className="font-semibold text-sm tabular-nums text-primary">
                    {formatKsh(cart.total)}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {serverPagination && serverPagination.totalPages > 1 ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest">
              <Pagination
                page={serverPagination.page}
                pageSize={serverPagination.pageSize}
                totalItems={serverPagination.totalItems}
                onPageChange={goToPage}
                itemLabel="abandoned carts"
              />
            </div>
          ) : null}
        </>
      )}

      {/* Details Modal */}
      {selectedCart && (
        <Modal
          open={Boolean(selectedCart)}
          title={`Cart: ${selectedCart.reference}`}
          onClose={() => setSelectedCart(null)}
        >
          <div className="space-y-5">
            <div className="rounded-2xl bg-surface-container-low p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-outline">Customer Contact</p>
                  <p className="mt-1 font-semibold text-base text-on-surface">{selectedCart.customerName}</p>
                  <p className="text-xs text-outline">{selectedCart.phone || selectedCart.email}</p>
                </div>
                <Pill tone="warning" className="shrink-0">
                  Pending Payment
                </Pill>
              </div>

              <div className="mt-4 flex flex-wrap gap-2.5">
                {selectedCart.email && (
                  <button
                    type="button"
                    disabled={Boolean(sendingChannel)}
                    onClick={() => sendRecovery(selectedCart, ["email"])}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-all hover:bg-primary/90 disabled:opacity-50 shadow-xs"
                  >
                    <Mail size={14} />
                    {sendingChannel === "email" ? "Sending…" : "Send Recovery Email"}
                  </button>
                )}
                {selectedCart.phone && (
                  <button
                    type="button"
                    disabled={Boolean(sendingChannel)}
                    onClick={() => sendRecovery(selectedCart, ["whatsapp"])}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary transition-all hover:bg-primary disabled:opacity-50 shadow-xs"
                  >
                    <MessageCircle size={14} />
                    {sendingChannel === "whatsapp" ? "Sending…" : "Send Recovery WhatsApp"}
                  </button>
                )}
                {selectedCart.email && selectedCart.phone && (
                  <button
                    type="button"
                    disabled={Boolean(sendingChannel)}
                    onClick={() => sendRecovery(selectedCart, ["email", "whatsapp"])}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 text-xs font-semibold text-on-surface transition-all hover:bg-surface-container-low disabled:opacity-50 shadow-xs"
                  >
                    <Send size={13} />
                    {sendingChannel === "email+whatsapp" ? "Sending…" : "Send Both"}
                  </button>
                )}
              </div>
              <p className="mt-2.5 text-[11px] text-outline">
                Uses your editable <strong>Abandoned Cart Recovery</strong> template from Message Templates.
              </p>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-outline mb-3">Reserved Items</p>
              <div className="space-y-2.5">
                {selectedCart.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center text-sm py-2 border-b border-outline-variant/30">
                    <div>
                      <p className="font-semibold text-on-surface">{item.name}</p>
                      <p className="text-xs text-outline">{item.quantity} × {formatKsh(item.unitPrice)}</p>
                    </div>
                    <span className="font-semibold text-on-surface">{formatKsh(item.lineTotal)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex justify-between items-baseline font-bold text-base border-t border-outline-variant/60 pt-3">
                <span>Total Amount:</span>
                <span className="text-xl text-primary font-headline">{formatKsh(selectedCart.total)}</span>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
