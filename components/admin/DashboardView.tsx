"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Info,
  MessageSquare,
} from "lucide-react";
import { formatKsh, formatNumber } from "@/lib/format";
import { relativeDate } from "@/lib/admin/format";
import { getDashboardMetrics } from "@/lib/admin/metrics";
import type { AdminProduct, AdminView } from "@/lib/admin/types";
import { Card, Pagination, Pill, SectionTitle, Tooltip } from "./ui";
import ProductDetailsModal from "./ProductDetailsModal";
import { useLiveNow } from "./useLiveNow";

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
  tooltip: string;
  href: string;
  accent?: "primary" | "default";
};

const DASHBOARD_ORDERS_PAGE_SIZE = 5;
const DASHBOARD_PRODUCTS_PAGE_SIZE = 5;

export default function DashboardView({ data }: { data: AdminView }) {
  const [summaryTab, setSummaryTab] = useState<SummaryTab>("sales");
  const [ordersPage, setOrdersPage] = useState(1);
  const [productsPage, setProductsPage] = useState(1);
  const [viewingProduct, setViewingProduct] = useState<AdminProduct | null>(
    null,
  );
  const liveNow = useLiveNow(30_000);
  const metrics = getDashboardMetrics(data);

  const allOrdersSorted = [...data.orders].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const ordersTotalPages = Math.max(
    1,
    Math.ceil(allOrdersSorted.length / DASHBOARD_ORDERS_PAGE_SIZE),
  );
  const safeOrdersPage = Math.min(ordersPage, ordersTotalPages);
  const recentOrders = allOrdersSorted.slice(
    (safeOrdersPage - 1) * DASHBOARD_ORDERS_PAGE_SIZE,
    safeOrdersPage * DASHBOARD_ORDERS_PAGE_SIZE,
  );

  const allTopProducts = [...data.products].sort((a, b) => b.sales - a.sales);
  const productsTotalPages = Math.max(
    1,
    Math.ceil(allTopProducts.length / DASHBOARD_PRODUCTS_PAGE_SIZE),
  );
  const safeProductsPage = Math.min(productsPage, productsTotalPages);
  const pagedTopProducts = allTopProducts.slice(
    (safeProductsPage - 1) * DASHBOARD_PRODUCTS_PAGE_SIZE,
    safeProductsPage * DASHBOARD_PRODUCTS_PAGE_SIZE,
  );

  const productsById = new Map(data.products.map((product) => [product.id, product]));

  const pendingOrdersList = [...data.orders]
    .filter((order) => order.status === "pending")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const unreadMessagesList = [...data.messages]
    .filter((message) => message.status === "unread")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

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

  const summarySections: Record<
    SummaryTab,
    {
      label: string;
      tooltip: string;
      subtitle: string;
      note: string;
      href: string;
      linkLabel: string;
      items: SummaryMetric[];
    }
  > = {
    sales: {
      label: "Sales",
      tooltip:
        "Track paid M-Pesa revenue, average order value, pending payments, and total order count.",
      subtitle: "Revenue and checkout performance from paid orders",
      note: "M-Pesa reconciliation is active across all storefront orders",
      href: "/admin/orders",
      linkLabel: "Open orders",
      items: [
        {
          label: "Paid revenue",
          value: formatKsh(metrics.revenue),
          hint: `${formatNumber(metrics.paidOrders)} completed checkouts`,
          tooltip:
            "Total KSh collected from orders with confirmed payment. Click to view paid orders.",
          href: "/admin/orders?status=paid",
          accent: "primary",
        },
        {
          label: "Average order value",
          value: formatKsh(metrics.averageOrder),
          hint: "Across paid orders",
          tooltip:
            "Paid revenue divided by the number of completed paid orders. Click to inspect paid orders.",
          href: "/admin/orders?status=paid",
        },
        {
          label: "Awaiting payment",
          value: formatNumber(metrics.pending),
          hint: "Orders pending settlement",
          tooltip:
            "Orders initiated at checkout that have not yet completed M-Pesa confirmation. Click to follow up.",
          href: "/admin/orders?status=pending",
        },
        {
          label: "Total orders",
          value: formatNumber(data.orders.length),
          hint: "Recorded in store history",
          tooltip:
            "All storefront orders across paid, pending, failed, and cancelled states. Click to view all orders.",
          href: "/admin/orders",
        },
      ],
    },
    fulfilment: {
      label: "Fulfilment",
      tooltip:
        "Monitor county delivery routes, JKUAT lab pickups, completed orders, and abandoned checkouts.",
      subtitle: "Live breakdown of deliveries, JKUAT lab pickups, and completed orders",
      note: "JKUAT Mushroom Production Unit dispatch queue",
      href: "/admin/orders",
      linkLabel: "Manage fulfilment",
      items: [
        {
          label: "Delivery routes",
          value: formatNumber(deliveryOrders),
          hint: "Scheduled for county delivery",
          tooltip:
            "Active orders (excluding failed or cancelled) scheduled for county delivery dispatch.",
          href: "/admin/orders?fulfilment=pending_delivery",
        },
        {
          label: "JKUAT lab pickup",
          value: formatNumber(pickupOrders),
          hint: "Ready for on-site collection",
          tooltip:
            "Active orders set for customer collection at JHUB / JKUAT Mushroom Production Unit.",
          href: "/admin/orders?fulfilment=pending_pickup",
        },
        {
          label: "Paid & fulfilled",
          value: formatNumber(metrics.paidOrders),
          hint: "Settled customer orders",
          tooltip:
            "Orders with confirmed payment that are ready for or have completed dispatch.",
          href: "/admin/orders?fulfilment=completed",
          accent: "primary",
        },
        {
          label: "Abandoned carts",
          value: formatNumber(abandonedCarts.length),
          hint: `${formatKsh(recoverableRevenue)} recoverable`,
          tooltip:
            "Pending or failed checkouts that can still be followed up to recover lost sales.",
          href: "/admin/abandoned-carts",
        },
      ],
    },
    customers: {
      label: "Customers",
      tooltip:
        "Review registered storefront buyers, active newsletter subscribers, recoverable cart value, and unread messages.",
      subtitle: "Buyer base, newsletter reach, and unfinished checkout sessions",
      note: "Includes direct storefront buyers and active newsletter subscribers",
      href: "/admin/customers",
      linkLabel: "View customers",
      items: [
        {
          label: "Total customers",
          value: formatNumber(data.customers.length),
          hint: "Registered store buyers",
          tooltip:
            "Unique customer profiles created from storefront checkouts. Click to browse the customer directory.",
          href: "/admin/customers",
          accent: "primary",
        },
        {
          label: "Active subscribers",
          value: formatNumber(activeSubscribers),
          hint: `Out of ${formatNumber(data.subscribers.length)} total sign-ups`,
          tooltip:
            "Newsletter contacts currently subscribed to receive updates and farm campaigns.",
          href: "/admin/newsletter",
        },
        {
          label: "Recoverable carts",
          value: formatKsh(recoverableRevenue),
          hint: `${formatNumber(abandonedCarts.length)} unfinished checkouts`,
          tooltip:
            "Combined KSh value of pending and failed checkouts eligible for customer follow-up.",
          href: "/admin/abandoned-carts",
        },
        {
          label: "Unread inquiries",
          value: formatNumber(metrics.unreadMessages),
          hint: `${formatNumber(data.messages.length)} total inbox threads`,
          tooltip:
            "Contact form messages waiting to be read or replied to in the admin inbox.",
          href: "/admin/messages?status=unread",
        },
      ],
    },
    inventory: {
      label: "Inventory",
      tooltip:
        "Inspect active shop listings, low-stock alerts, out-of-stock products, and total units sold.",
      subtitle: "Catalogue stock health, active listings, and cumulative units sold",
      note: `Low-stock alert threshold is set to ${formatNumber(data.settings.lowStockThreshold)} units`,
      href: "/admin/products",
      linkLabel: "Manage catalogue",
      items: [
        {
          label: "Active products",
          value: formatNumber(metrics.activeProducts),
          hint: `${formatNumber(data.products.length)} total catalogue items`,
          tooltip:
            "Products currently published and visible for purchase on the storefront.",
          href: "/admin/products?status=active",
          accent: "primary",
        },
        {
          label: "Low-stock items",
          value: formatNumber(metrics.lowStock.length),
          hint: `At or below ${formatNumber(data.settings.lowStockThreshold)} units`,
          tooltip:
            `Products with ${formatNumber(data.settings.lowStockThreshold)} or fewer units left in stock that need restocking soon.`,
          href: "/admin/products?status=low_stock",
        },
        {
          label: "Out of stock",
          value: formatNumber(outOfStockCount),
          hint: "Unavailable on storefront",
          tooltip:
            "Catalogue items currently at 0 units in stock and blocked from checkout until restocked.",
          href: "/admin/products?status=out_of_stock",
        },
        {
          label: "Units fulfilled",
          value: formatNumber(totalUnitsSold),
          hint: "Total product units sold",
          tooltip:
            "Cumulative quantity of individual product units sold across the entire catalogue.",
          href: "/admin/products",
        },
      ],
    },
  };

  const activeSummary = summarySections[summaryTab];

  return (
    <div className="space-y-6">
      {/* 1. Welcome Admin Section */}
      <Card className="overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-label-sm font-semibold uppercase tracking-widest text-outline">
              Overview
            </p>
            <h1 className="mt-2 font-headline text-headline-lg font-bold tracking-tight text-on-surface sm:text-headline-xl">
              Welcome back, Administrator
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-3">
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

          {/* Botanical Mushroom Illustration */}
          <div className="relative mx-auto h-36 w-52 shrink-0 sm:mx-0 sm:h-40 sm:w-56 lg:h-44 lg:w-64">
            <Image
              src="/images/admin/welcome-mushrooms.jpg"
              alt="Botanical mushroom illustration"
              fill
              priority
              sizes="(min-width: 1024px) 256px, 224px"
              className="scale-115 object-contain object-center mix-blend-multiply"
            />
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
          <div className="max-h-[420px] min-h-[260px] divide-y divide-outline-variant/40 overflow-y-auto">
            {metrics.lowStock.map((product) => (
              <Link
                key={`stock-${product.id}`}
                href={`/admin/products?product=${encodeURIComponent(product.id)}`}
                className="group flex cursor-pointer items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-surface-container-low/60"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-surface-container-low ring-1 ring-outline-variant/30 transition-transform duration-200 group-hover:scale-105">
                    <Image
                      src={product.image || "/images/shop/pumice-grow-kit.jpg"}
                      alt={product.imageAlt || product.name}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-sm text-on-surface transition-colors group-hover:text-primary">
                      {product.name}
                    </p>
                    <p className="text-xs text-outline">
                      SKU {product.sku} · Low-stock threshold ({formatNumber(data.settings.lowStockThreshold)} units)
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`whitespace-nowrap text-label-sm font-semibold tabular-nums ${
                      product.stock === 0
                        ? "text-on-secondary-fixed-variant"
                        : "text-secondary"
                    }`}
                  >
                    {product.stock === 0
                      ? "Out of stock"
                      : `${formatNumber(product.stock)} left`}
                  </span>
                  <ChevronRight
                    size={16}
                    className="text-outline transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </div>
              </Link>
            ))}

            {unreadMessagesList.map((message) => (
              <Link
                key={`msg-${message.id}`}
                href={`/admin/messages?message=${encodeURIComponent(message.id)}`}
                className="group flex cursor-pointer items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-surface-container-low/60"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <MessageSquare size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-sm text-on-surface transition-colors group-hover:text-primary">
                      {message.name} · {message.subject}
                    </p>
                    <p className="truncate text-xs text-outline">
                      Unread inquiry · {relativeDate(message.createdAt, liveNow ?? undefined)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="whitespace-nowrap text-label-sm font-semibold text-secondary">
                    Unread
                  </span>
                  <ChevronRight
                    size={16}
                    className="text-outline transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </div>
              </Link>
            ))}

            {pendingOrdersList.map((order) => {
              const primaryItem = order.items[0];
              const matchedProduct = primaryItem
                ? productsById.get(primaryItem.productId)
                : undefined;
              const extraItems = Math.max(0, order.items.length - 1);
              const itemSummary = primaryItem
                ? `${primaryItem.name}${extraItems > 0 ? ` +${extraItems} more` : ""}`
                : "Storefront order";

              return (
                <Link
                  key={`order-${order.id}`}
                  href={`/admin/orders?order=${encodeURIComponent(order.id)}`}
                  className="group flex cursor-pointer items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-surface-container-low/60"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-surface-container-low ring-1 ring-outline-variant/30 transition-transform duration-200 group-hover:scale-105">
                      <Image
                        src={matchedProduct?.image || "/images/shop/pumice-grow-kit.jpg"}
                        alt={matchedProduct?.imageAlt || itemSummary}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-sm text-on-surface transition-colors group-hover:text-primary">
                        {order.reference} · {itemSummary}
                      </p>
                      <p className="truncate text-xs text-outline">
                        {order.customerName} · {formatKsh(order.total)} ·{" "}
                        {relativeDate(order.createdAt, liveNow ?? undefined)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="whitespace-nowrap text-label-sm font-semibold text-secondary">
                      Pending
                    </span>
                    <ChevronRight
                      size={16}
                      className="text-outline transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                    />
                  </div>
                </Link>
              );
            })}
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
                <Tooltip
                  key={key}
                  content={summarySections[key].tooltip}
                  side="top"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSummaryTab(key)}
                    className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 ${active
                      ? "bg-primary text-on-primary shadow-xs"
                      : "text-on-surface-variant hover:bg-surface-container/60 hover:text-on-surface"
                      }`}
                  >
                    {summarySections[key].label}
                  </button>
                </Tooltip>
              );
            })}
          </div>
        </div>

        <div className="p-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {activeSummary.items.map((item) => (
              <Tooltip
                key={item.label}
                content={item.tooltip}
                side="top"
                className="block h-full"
              >
                <Link
                  href={item.href}
                  className="group block h-full rounded-2xl border border-transparent bg-surface-container-low/75 p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/25 hover:bg-surface-container-low hover:shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-outline transition-colors group-hover:text-primary">
                      {item.label}
                      <Info
                        size={13}
                        aria-hidden="true"
                        className="shrink-0 text-outline/60 transition-colors group-hover:text-primary"
                      />
                    </span>
                    <ArrowUpRight
                      size={15}
                      aria-hidden="true"
                      className="shrink-0 text-outline/60 transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                    />
                  </div>
                  <p
                    className={`mt-2.5 font-headline text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${item.accent === "primary" ? "text-primary" : "text-on-surface"
                      }`}
                  >
                    {item.value}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-on-surface-variant/85">
                    {item.hint}
                  </p>
                </Link>
              </Tooltip>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/35 pt-4 text-xs text-on-surface-variant">
            <span>{activeSummary.note}</span>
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
        <Card className="flex min-w-0 flex-col overflow-hidden">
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
          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-low text-label-sm font-semibold uppercase tracking-wider text-outline">
                <tr>
                  <th className="px-6 py-3.5">Order</th>
                  <th className="px-6 py-3.5">Customer</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Total (KSh)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/35">
                {recentOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition-colors duration-150 hover:bg-surface-container-low/50"
                  >
                    <td className="whitespace-nowrap px-6 py-4 font-semibold text-primary">
                      <Link
                        href={`/admin/orders?order=${encodeURIComponent(order.id)}`}
                        className="hover:underline"
                      >
                        {order.reference}
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-semibold text-on-surface">{order.customerName}</p>
                      <p className="text-xs text-outline">
                        {relativeDate(order.createdAt, liveNow ?? undefined)}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <Pill tone={statusTone[order.status]}>{order.status}</Pill>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right font-semibold tabular-nums text-on-surface">
                      {formatNumber(order.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={safeOrdersPage}
            pageSize={DASHBOARD_ORDERS_PAGE_SIZE}
            totalItems={allOrdersSorted.length}
            onPageChange={setOrdersPage}
            itemLabel="orders"
          />
        </Card>

        <Card className="flex min-w-0 flex-col overflow-hidden">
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
          <div className="flex-1 divide-y divide-outline-variant/35">
            {pagedTopProducts.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => setViewingProduct(product)}
                className="group flex w-full cursor-pointer items-center gap-3.5 px-6 py-3.5 text-left transition-colors hover:bg-surface-container-low/65"
              >
                <span className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-surface-container-low ring-1 ring-outline-variant/30 transition-transform duration-200 group-hover:scale-105">
                  <Image
                    src={product.image || "/images/shop/pumice-grow-kit.jpg"}
                    alt={product.imageAlt || product.name}
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-sm text-on-surface transition-colors group-hover:text-primary group-hover:underline">
                    {product.name}
                  </p>
                  <p className="text-xs text-outline">{formatKsh(product.price)}</p>
                </div>
                <span className="whitespace-nowrap text-xs font-bold tabular-nums text-on-surface">
                  {formatNumber(product.sales)} sold
                </span>
              </button>
            ))}
          </div>
          <Pagination
            page={safeProductsPage}
            pageSize={DASHBOARD_PRODUCTS_PAGE_SIZE}
            totalItems={allTopProducts.length}
            onPageChange={setProductsPage}
            itemLabel="products"
          />
        </Card>
      </div>

      {/* Product Details Modal */}
      <ProductDetailsModal
        product={viewingProduct}
        lowStockThreshold={data.settings.lowStockThreshold}
        onClose={() => setViewingProduct(null)}
      />
    </div>
  );
}
