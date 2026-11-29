"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Banknote,
  Clock3,
  Package,
  TrendingUp,
} from "lucide-react";
import { formatKsh } from "@/lib/format";
import { relativeDate } from "@/lib/admin/format";
import { getDashboardMetrics } from "@/lib/admin/metrics";
import type { AdminView } from "@/lib/admin/types";
import { Card, PageHeader, Pill, SectionTitle, StatCard } from "./ui";

const statusTone = {
  pending: "warning",
  paid: "forest",
  failed: "danger",
  cancelled: "neutral",
} as const;

export default function DashboardView({ data }: { data: AdminView }) {
  const metrics = getDashboardMetrics(data);
  const maxRevenue = Math.max(...metrics.sales.map((point) => point.revenue), 1);
  const recentOrders = [...data.orders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  return (
    <>
      <PageHeader
        eyebrow="Farm Operations"
        title="Store &amp; Farm Overview"
        description="Daily sales, live crop harvest supplies, and active orders."
        actions={
          <Link
            href="/admin/orders"
            className="inline-flex h-9.5 items-center justify-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold uppercase tracking-wider text-on-primary transition-all hover:bg-primary/90"
          >
            All Orders
            <ArrowUpRight size={14} />
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Revenue (paid orders)"
          value={formatKsh(metrics.revenue)}
          hint={`${metrics.paidOrders} paid orders`}
          icon={Banknote}
        />
        <StatCard
          label="Awaiting payment"
          value={String(metrics.pending)}
          hint="Orders pending action"
          icon={Clock3}
          tone="warning"
        />
        <StatCard
          label="Average order value"
          value={formatKsh(metrics.averageOrder)}
          hint="Across all paid checkouts"
          icon={TrendingUp}
        />
        <StatCard
          label="Low-stock items"
          value={String(metrics.lowStock.length)}
          hint={`${metrics.activeProducts} active products`}
          icon={Package}
          tone="ember"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        {/* Real Farm Fulfilment & Operations Stream (Replaces empty mock chart) */}
        <Card>
          <SectionTitle
            title="Fulfilment & Dispatch Pipeline"
            subtitle="Live status of current orders awaiting packing, delivery, or pickup"
            action={
              <Link
                href="/admin/orders"
                className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
              >
                View Orders →
              </Link>
            }
          />
          <div className="p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl bg-surface-container-low p-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-outline">
                  Delivery Routes
                </span>
                <p className="mt-2 text-2xl font-bold font-headline text-on-surface">
                  {data.orders.filter((o) => o.pickupOption === "delivery" && o.status !== "failed" && o.status !== "cancelled").length}
                </p>
                <p className="mt-1 text-xs text-on-surface-variant">Scheduled for county courier</p>
              </div>

              <div className="rounded-2xl bg-surface-container-low p-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-outline">
                  JKUAT Lab Pickup
                </span>
                <p className="mt-2 text-2xl font-bold font-headline text-on-surface">
                  {data.orders.filter((o) => o.pickupOption === "jkuat" && o.status !== "failed" && o.status !== "cancelled").length}
                </p>
                <p className="mt-1 text-xs text-on-surface-variant">Ready for customer collection</p>
              </div>

              <div className="rounded-2xl bg-surface-container-low p-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-outline">
                  Completed / Paid
                </span>
                <p className="mt-2 text-2xl font-bold font-headline text-primary">
                  {data.orders.filter((o) => o.status === "paid").length}
                </p>
                <p className="mt-1 text-xs text-on-surface-variant">Successfully received</p>
              </div>
            </div>

            <div className="mt-6 border-t border-outline-variant/30 pt-4 flex flex-wrap items-center justify-between text-xs text-on-surface-variant gap-2">
              <span>M-Pesa automated reconciliation active</span>
              <span className="font-semibold text-primary">JKUAT Mushroom Production Unit</span>
            </div>
          </div>
        </Card>

        <Card>
          <SectionTitle
            title="Needs attention"
            subtitle="Inventory below low-stock threshold"
            action={
              <Link
                href="/admin/products"
                className="text-label-md font-semibold text-primary hover:underline"
              >
                Manage
              </Link>
            }
          />
          <div className="divide-y divide-outline-variant/50">
            {metrics.lowStock.length === 0 ? (
              <p className="px-5 py-8 text-center text-body-sm text-on-surface-variant">
                Everything is well stocked.
              </p>
            ) : (
              metrics.lowStock.slice(0, 5).map((product) => (
                <div key={product.id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-container-low">
                    <Package size={16} className="text-outline" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-label-md font-semibold text-on-surface">{product.name}</p>
                    <p className="text-label-sm text-outline">{product.sku}</p>
                  </div>
                  <Pill tone="ember">{product.stock} left</Pill>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <SectionTitle
            title="Recent orders"
            subtitle="Latest orders requiring dispatch or confirmation"
            action={
              <Link
                href="/admin/orders"
                className="text-label-md font-semibold text-primary hover:underline"
              >
                View all
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="border-b border-outline-variant/60 bg-surface-container-low text-label-sm font-semibold uppercase text-outline">
                <tr>
                  <th className="px-5 py-2.5">Order</th>
                  <th className="px-5 py-2.5">Customer</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/50">
                {recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-surface-container-low/60">
                    <td className="whitespace-nowrap px-5 py-3 font-semibold text-primary">
                      {order.reference}
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-on-surface">{order.customerName}</p>
                      <p className="text-label-sm text-outline">{relativeDate(order.createdAt)}</p>
                    </td>
                    <td className="px-5 py-3">
                      <Pill tone={statusTone[order.status]}>{order.status}</Pill>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-label-md text-on-surface">
                      {formatKsh(order.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <SectionTitle
            title="Top selling products"
            subtitle="By units fulfilled to date"
          />
          <div className="divide-y divide-outline-variant/50">
            {metrics.topProducts.map((product) => (
              <div key={product.id} className="flex items-center gap-3 px-5 py-3.5">
                <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-surface-container-low">
                  <Image
                    src={product.image || "/images/product/pumice-1.jpg"}
                    alt={product.imageAlt || product.name}
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-label-md font-semibold text-on-surface">{product.name}</p>
                  <p className="text-label-sm text-outline">{formatKsh(product.price)}</p>
                </div>
                <span className="font-label-md font-bold text-on-surface">
                  {product.sales} sold
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
