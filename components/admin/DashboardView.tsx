"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Clock3,
  MessageSquare,
  Package,
} from "lucide-react";
import { formatKsh } from "@/lib/format";
import { relativeDate } from "@/lib/admin/format";
import { getDashboardMetrics } from "@/lib/admin/metrics";
import type { AdminView } from "@/lib/admin/types";
import { Card, Pill, SectionTitle } from "./ui";

const statusTone = {
  pending: "warning",
  paid: "forest",
  failed: "danger",
  cancelled: "neutral",
} as const;

type SummaryTab = "sales" | "fulfilment" | "customers" | "inventory";

type SummaryMetric = {
  label: string;
  value: string;
  hint: string;
  accent?: "primary" | "default";
};

export default function DashboardView({ data }: { data: AdminView }) {
  const [summaryTab, setSummaryTab] = useState<SummaryTab>("sales");
  const metrics = getDashboardMetrics(data);

  const recentOrders = [...data.orders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const deliveryOrders = data.orders.filter(
    (o) => o.pickupOption === "delivery" && o.status !== "failed" && o.status !== "cancelled",
  ).length;

  const pickupOrders = data.orders.filter(
    (o) => o.pickupOption === "jkuat" && o.status !== "failed" && o.status !== "cancelled",
  ).length;

  const abandonedCarts = data.orders.filter(
    (o) => o.status === "pending" || o.status === "failed",
  );
  const recoverableRevenue = abandonedCarts.reduce((sum, o) => sum + o.total, 0);

  const activeSubscribers = data.subscribers.filter((s) => s.status === "active").length;
  const totalUnitsSold = data.products.reduce((sum, p) => sum + p.sales, 0);
  const outOfStockCount = data.products.filter((p) => p.stock === 0).length;

  const attentionCount =
    metrics.pending + metrics.lowStock.length + metrics.unreadMessages;

  const attentionParts: string[] = [];
  if (metrics.pending > 0) {
    attentionParts.push(`${metrics.pending} pending ${metrics.pending === 1 ? "order" : "orders"}`);
  }
  if (metrics.lowStock.length > 0) {
    attentionParts.push(
      `${metrics.lowStock.length} low-stock ${metrics.lowStock.length === 1 ? "item" : "items"}`,
    );
  }
  if (metrics.unreadMessages > 0) {
    attentionParts.push(
      `${metrics.unreadMessages} unread ${metrics.unreadMessages === 1 ? "message" : "messages"}`,
    );
  }

  const summarySections: Record<
    SummaryTab,
    {
      label: string;
      subtitle: string;
      note: string;
      href: string;
      linkLabel: string;
      items: SummaryMetric[];
    }
  > = {
    sales: {
      label: "Sales",
      subtitle: "Revenue and checkout performance from paid orders",
      note: "M-Pesa reconciliation is active across all storefront orders",
      href: "/admin/orders",
      linkLabel: "Open orders",
      items: [
        {
          label: "Paid revenue",
          value: formatKsh(metrics.revenue),
          hint: `${metrics.paidOrders} completed checkouts`,
          accent: "primary",
        },
        {
          label: "Average order value",
          value: formatKsh(metrics.averageOrder),
          hint: "Across paid orders",
        },
        {
          label: "Awaiting payment",
          value: String(metrics.pending),
          hint: "Orders pending settlement",
        },
        {
          label: "Total orders",
          value: String(data.orders.length),
          hint: "Recorded in store history",
        },
      ],
    },
    fulfilment: {
      label: "Fulfilment",
      subtitle: "Live breakdown of deliveries, JKUAT lab pickups, and completed orders",
      note: "JKUAT Mushroom Production Unit dispatch queue",
      href: "/admin/orders",
      linkLabel: "Manage fulfilment",
      items: [
        {
          label: "Delivery routes",
          value: String(deliveryOrders),
          hint: "Scheduled for county delivery",
        },
        {
          label: "JKUAT lab pickup",
          value: String(pickupOrders),
          hint: "Ready for on-site collection",
        },
        {
          label: "Paid & fulfilled",
          value: String(metrics.paidOrders),
          hint: "Settled customer orders",
          accent: "primary",
        },
        {
          label: "Abandoned carts",
          value: String(abandonedCarts.length),
          hint: `${formatKsh(recoverableRevenue)} recoverable`,
        },
      ],
    },
    customers: {
      label: "Customers",
      subtitle: "Buyer base, newsletter reach, and unfinished checkout sessions",
      note: "Includes direct storefront buyers and active newsletter subscribers",
      href: "/admin/customers",
      linkLabel: "View customers",
      items: [
        {
          label: "Total customers",
          value: String(data.customers.length),
          hint: "Registered store buyers",
          accent: "primary",
        },
        {
          label: "Active subscribers",
          value: String(activeSubscribers),
          hint: `Out of ${data.subscribers.length} total sign-ups`,
        },
        {
          label: "Recoverable carts",
          value: formatKsh(recoverableRevenue),
          hint: `${abandonedCarts.length} unfinished checkouts`,
        },
        {
          label: "Unread inquiries",
          value: String(metrics.unreadMessages),
          hint: `${data.messages.length} total inbox threads`,
        },
      ],
    },
    inventory: {
      label: "Inventory",
      subtitle: "Catalogue stock health, active listings, and cumulative units sold",
      note: `Low-stock alert threshold is set to ${data.settings.lowStockThreshold} units`,
      href: "/admin/products",
      linkLabel: "Manage catalogue",
      items: [
        {
          label: "Active products",
          value: String(metrics.activeProducts),
          hint: `${data.products.length} total catalogue items`,
          accent: "primary",
        },
        {
          label: "Low-stock items",
          value: String(metrics.lowStock.length),
          hint: `At or below ${data.settings.lowStockThreshold} units`,
        },
        {
          label: "Out of stock",
          value: String(outOfStockCount),
          hint: "Unavailable on storefront",
        },
        {
          label: "Units fulfilled",
          value: String(totalUnitsSold),
          hint: "Total product units sold",
        },
      ],
    },
  };

  const activeSummary = summarySections[summaryTab];

  return (
    <div className="space-y-6">
      {/* 1. Welcome Admin Section */}
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-outline">
                Overview
              </span>
              {attentionCount === 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-fixed px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-on-primary-fixed">
                  <CheckCircle2 size={13} strokeWidth={2.3} />
                  All clear
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-fixed px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-on-secondary-fixed">
                  <AlertCircle size={13} strokeWidth={2.3} />
                  {attentionCount} {attentionCount === 1 ? "item" : "items"} waiting
                </span>
              )}
            </div>

            <h1 className="mt-2.5 font-headline text-headline-lg font-bold tracking-tight text-on-surface sm:text-headline-xl">
              Welcome back, Admin
            </h1>

            <p className="mt-2 max-w-2xl text-body-md text-on-surface-variant">
              {attentionCount === 0
                ? "Nothing is waiting on you right now. Orders, inventory and customer inquiries are all clear — review orders or view your customers anytime."
                : `You have ${attentionParts.join(", ")} waiting for attention. Review orders or view your customers to keep the store running smoothly.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/admin/orders"
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-on-primary shadow-2xs transition-all duration-150 hover:bg-primary/90 active:scale-[0.98]"
            >
              Review orders
            </Link>
            <Link
              href="/admin/customers"
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-5 text-sm font-semibold text-on-surface transition-all duration-150 hover:bg-surface-container-low active:scale-[0.98]"
            >
              View customers
            </Link>
          </div>
        </div>
      </Card>

      {/* 2. Needs Attention Card */}
      <Card className="overflow-hidden">
        <SectionTitle
          title="Needs attention"
          subtitle="Pending orders, low-stock inventory, and unread customer messages"
          action={
            attentionCount === 0 ? (
              <Pill tone="forest">All clear</Pill>
            ) : (
              <Link
                href="/admin/products"
                className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
              >
                Manage stock
              </Link>
            )
          }
        />

        {attentionCount === 0 ? (
          <div className="flex items-center gap-3 px-6 py-8 text-sm text-on-surface-variant">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-fixed text-primary">
              <CheckCircle2 size={18} />
            </span>
            <p>Everything is well stocked, payments are settled, and your inbox is caught up.</p>
          </div>
        ) : (
          <div className="divide-y divide-outline-variant/40">
            {metrics.pending > 0 && (
              <Link
                href="/admin/orders"
                className="group flex cursor-pointer items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-surface-container-low/60"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-tertiary-fixed/70 text-tertiary">
                    <Clock3 size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-on-surface group-hover:text-primary transition-colors">
                      {metrics.pending} {metrics.pending === 1 ? "order" : "orders"} awaiting payment confirmation
                    </p>
                    <p className="text-xs text-outline">
                      Check M-Pesa status or follow up with customers before dispatch
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Pill tone="warning">{metrics.pending} pending</Pill>
                  <ChevronRight
                    size={16}
                    className="text-outline transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </div>
              </Link>
            )}

            {metrics.unreadMessages > 0 && (
              <Link
                href="/admin/messages"
                className="group flex cursor-pointer items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-surface-container-low/60"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-container-high text-on-surface">
                    <MessageSquare size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-on-surface group-hover:text-primary transition-colors">
                      {metrics.unreadMessages} unread contact {metrics.unreadMessages === 1 ? "message" : "messages"}
                    </p>
                    <p className="text-xs text-outline">
                      Customer questions waiting for a response in your inbox
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Pill tone="neutral">{metrics.unreadMessages} unread</Pill>
                  <ChevronRight
                    size={16}
                    className="text-outline transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </div>
              </Link>
            )}

            {metrics.lowStock.slice(0, 5).map((product) => (
              <Link
                key={product.id}
                href="/admin/products"
                className="group flex cursor-pointer items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-surface-container-low/60"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary-fixed/70 text-secondary">
                    <Package size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-sm text-on-surface group-hover:text-primary transition-colors">
                      {product.name}
                    </p>
                    <p className="text-xs text-outline">
                      SKU {product.sku} · Below low-stock threshold ({data.settings.lowStockThreshold} units)
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Pill tone={product.stock === 0 ? "danger" : "ember"}>
                    {product.stock === 0 ? "Out of stock" : `${product.stock} left`}
                  </Pill>
                  <ChevronRight
                    size={16}
                    className="text-outline transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* 3. Summaries Card with Interactive Section Picker */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-outline-variant/50 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-headline text-headline-sm font-bold text-on-surface">
              Summaries
            </h2>
            <p className="mt-0.5 text-body-sm text-on-surface-variant">
              {activeSummary.subtitle}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Summary sections"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-surface-container-low p-1"
          >
            {(Object.keys(summarySections) as SummaryTab[]).map((key) => {
              const active = summaryTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSummaryTab(key)}
                  className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 ${
                    active
                      ? "bg-primary text-on-primary shadow-xs"
                      : "text-on-surface-variant hover:bg-surface-container/60 hover:text-on-surface"
                  }`}
                >
                  {summarySections[key].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {activeSummary.items.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-surface-container-low/75 p-5 transition-colors duration-150 hover:bg-surface-container-low"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-outline">
                  {item.label}
                </p>
                <p
                  className={`mt-2.5 font-headline text-2xl font-bold tracking-tight sm:text-3xl ${
                    item.accent === "primary" ? "text-primary" : "text-on-surface"
                  }`}
                >
                  {item.value}
                </p>
                <p className="mt-1.5 text-xs font-medium text-on-surface-variant/85">
                  {item.hint}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/35 pt-4 text-xs text-on-surface-variant">
           
            <Link
              href={activeSummary.href}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-primary hover:underline"
            >
              {activeSummary.linkLabel}
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </Card>

      {/* 4. Recent Orders & Top Selling Products */}
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          <SectionTitle
            title="Recent orders"
            subtitle="Latest orders requiring dispatch or confirmation"
            action={
              <Link
                href="/admin/orders"
                className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
              >
                View all
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-low text-xs font-semibold uppercase tracking-wider text-outline">
                <tr>
                  <th className="px-6 py-3.5">Order</th>
                  <th className="px-6 py-3.5">Customer</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/35">
                {recentOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition-colors duration-150 hover:bg-surface-container-low/50"
                  >
                    <td className="whitespace-nowrap px-6 py-4 font-semibold text-primary">
                      <Link href="/admin/orders" className="hover:underline">
                        {order.reference}
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-semibold text-on-surface">{order.customerName}</p>
                      <p className="text-xs text-outline">{relativeDate(order.createdAt)}</p>
                    </td>
                    <td className="px-6 py-4">
                      <Pill tone={statusTone[order.status]}>{order.status}</Pill>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right font-semibold text-on-surface">
                      {formatKsh(order.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <SectionTitle
            title="Top selling products"
            subtitle="By units fulfilled to date"
            action={
              <Link
                href="/admin/products"
                className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
              >
                Catalogue
              </Link>
            }
          />
          <div className="divide-y divide-outline-variant/35">
            {metrics.topProducts.map((product) => (
              <div
                key={product.id}
                className="flex items-center gap-3.5 px-6 py-3.5 transition-colors hover:bg-surface-container-low/50"
              >
                <span className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-surface-container-low">
                  <Image
                    src={product.image || "/images/product/pumice-1.jpg"}
                    alt={product.imageAlt || product.name}
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-sm text-on-surface">{product.name}</p>
                  <p className="text-xs text-outline">{formatKsh(product.price)}</p>
                </div>
                <span className="whitespace-nowrap text-xs font-bold text-on-surface">
                  {product.sales} sold
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
