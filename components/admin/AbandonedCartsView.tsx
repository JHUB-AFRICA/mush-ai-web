"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Clock3,
  ExternalLink,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShoppingCartMinus,
} from "lucide-react";
import { formatKsh } from "@/lib/format";
import { formatDateTime, relativeDate } from "@/lib/admin/format";
import type { AdminOrder, AdminView } from "@/lib/admin/types";
import { Card, EmptyState, FilterCard, Input, Modal, PageHeader, Pill, StatCard } from "./ui";

export default function AbandonedCartsView({ data }: { data: AdminView }) {
  const [query, setQuery] = useState("");
  const [selectedCart, setSelectedCart] = useState<AdminOrder | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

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

  function triggerFeedback(msg: string) {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((current) => (current === msg ? null : current));
    }, 4500);
  }

  return (
    <>
      <PageHeader
        eyebrow="Conversion Recovery"
        title="Abandoned Carts"
        description="Customers who initiated checkout or selected items without completing payment."
      />

      {feedback && (
        <div className="mb-6 flex items-center gap-2.5 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-on-primary shadow-sm">
          <CheckCircle2 size={18} className="shrink-0 text-secondary-fixed" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Overview Metric Cards */}
      <div className="grid gap-5 sm:grid-cols-3 mb-6">
        <StatCard
          label="Unfinished checkouts"
          value={String(abandonedCarts.length)}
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

      {/* Abandoned Carts Table Card */}
      <Card className="overflow-hidden">
        {abandonedCarts.length === 0 ? (
          <EmptyState
            title="No abandoned carts found"
            description="All active checkout sessions have been converted or cleared."
            icon={ShoppingCartMinus}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-low text-xs font-semibold uppercase tracking-wider text-outline">
                <tr>
                  <th className="px-6 py-4">Reference</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Items in Cart</th>
                  <th className="px-6 py-4">Total Value</th>
                  <th className="px-6 py-4">Drop-off Time</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30 bg-surface-container-lowest">
                {abandonedCarts.map((cart) => (
                  <tr
                    key={cart.id}
                    onClick={() => setSelectedCart(cart)}
                    title="Click row to inspect cart and follow up"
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
                    <td className="px-6 py-4 font-semibold text-primary">
                      {formatKsh(cart.total)}
                    </td>
                    <td className="px-6 py-4 text-xs text-on-surface-variant">
                      <p>{relativeDate(cart.createdAt)}</p>
                      <p className="text-outline">{formatDateTime(cart.createdAt)}</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-outline group-hover:text-primary transition-colors">
                        View <ChevronRight size={14} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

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
                <span className="rounded-full bg-warning-container/40 px-3 py-1 text-xs font-bold text-on-warning-container">
                  Pending Payment
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                {selectedCart.email && (
                  <a
                    href={`mailto:${selectedCart.email}?subject=Your SmartMushroom Order (${selectedCart.reference})&body=Hello ${selectedCart.customerName}, we noticed you left items in your cart...`}
                    onClick={() => triggerFeedback(`Opened email draft for ${selectedCart.customerName}`)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-all hover:bg-primary/90 hover:scale-105 shadow-xs"
                  >
                    <Mail size={14} /> Email Follow-up
                  </a>
                )}
                {selectedCart.phone && (
                  <a
                    href={`https://wa.me/${selectedCart.phone.replace(/[^0-9]/g, "")}?text=Hello%20${encodeURIComponent(selectedCart.customerName)},%20we%20noticed%20you%20were%20ordering%20from%20SmartMushroom%20(Ref:%20${selectedCart.reference}).%20Do%20you%20need%20any%20assistance%20completing%20your%20purchase?`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => triggerFeedback(`Opened WhatsApp message for ${selectedCart.customerName}`)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-emerald-800 hover:scale-105 shadow-xs"
                  >
                    <Phone size={14} /> WhatsApp Chat
                  </a>
                )}
              </div>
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
