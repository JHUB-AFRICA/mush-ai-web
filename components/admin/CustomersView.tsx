"use client";

import { useMemo, useState } from "react";
import { Eye, Search, Users } from "lucide-react";
import { formatKsh, formatNumber } from "@/lib/format";
import { formatDate, initials } from "@/lib/admin/format";
import type { ServerPagination } from "@/lib/admin/pagination";
import type { AdminView } from "@/lib/admin/types";
import { useServerPagination } from "./useServerPagination";
import {
  Button,
  EmptyState,
  FilterCard,
  Modal,
  PageHeader,
  Pagination,
  Pill,
  Select,
  StatCard,
} from "./ui";

const CUSTOMERS_PAGE_SIZE = 10;

export default function CustomersView({
  data,
  serverPagination,
}: {
  data: AdminView;
  serverPagination?: ServerPagination;
}) {
  const { goToPage } = useServerPagination();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"spent" | "orders" | "name">("spent");
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const customers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.customers
      .filter((customer) =>
        needle
          ? `${customer.name} ${customer.email} ${customer.location}`
            .toLowerCase()
            .includes(needle)
          : true,
      )
      .sort((a, b) => {
        let diff = 0;
        if (sort === "name") diff = a.name.localeCompare(b.name);
        else if (sort === "orders") diff = b.orders - a.orders;
        else diff = b.totalSpent - a.totalSpent;
        return sortAsc ? -diff : diff;
      });
  }, [data.customers, query, sort, sortAsc]);

  const totalPages = serverPagination
    ? serverPagination.totalPages
    : Math.max(1, Math.ceil(customers.length / CUSTOMERS_PAGE_SIZE));
  const safePage = serverPagination ? serverPagination.page : Math.min(page, totalPages);
  const pagedCustomers = serverPagination
    ? customers
    : customers.slice(
        (safePage - 1) * CUSTOMERS_PAGE_SIZE,
        safePage * CUSTOMERS_PAGE_SIZE,
      );

  const selected = data.customers.find((customer) => customer.id === selectedId) ?? null;
  const totalSpent = data.customers.reduce((sum, customer) => sum + customer.totalSpent, 0);
  const repeatBuyers = data.customers.filter((c) => c.orders > 1).length;

  return (
    <>
      <PageHeader
        title="CUSTOMERS"
        description="Monitor buyer activity, order history, regional distribution, and total lifetime spend."
        actions={
          <div className="flex items-center gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-body-sm text-on-surface-variant">
            <Users size={16} />
            {formatNumber(data.customers.length)} registered customers
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total customers"
          value={formatNumber(data.customers.length)}
          hint="Registered active accounts"
          icon={Users}
        />
        <StatCard
          label="Repeat buyers"
          value={formatNumber(repeatBuyers)}
          hint="Placed more than 1 order"
          icon={Users}
          tone="ember"
        />
        <StatCard
          label="Customer lifetime spend"
          value={formatKsh(totalSpent)}
          hint="Across all customer cohorts"
          icon={Users}
        />
      </div>

      <div className="mt-6">
        <FilterCard
          title="Filters"
          subtitle="Refine customer directory"
          sortAsc={sortAsc}
          onToggleSort={() => setSortAsc(!sortAsc)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-3 text-outline" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by customer name, email, or county..."
                  className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest pl-9 pr-3 text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <p className="mt-1 text-label-sm text-outline">
                Search across names, email contacts, and Kenyan counties/towns.
              </p>
            </div>

            <div>
              <Select
                value={sort}
                onChange={(e) => setSort(e.target.value as "spent" | "orders" | "name")}
                aria-label="Sort customers"
              >
                <option value="spent">Sort by Highest Spend</option>
                <option value="orders">Sort by Total Orders</option>
                <option value="name">Sort Alphabetically</option>
              </Select>
              <p className="mt-1 text-label-sm text-outline">
                Prioritize high-value commercial accounts or order volume.
              </p>
            </div>
          </div>
        </FilterCard>
      </div>

      {/* Structured Customer Data Table or Floating Grid */}
      {customers.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest shadow-[0_2px_10px_rgba(5,45,22,0.04)]">
          <EmptyState
            icon={Users}
            title="No customers found"
            description="Try a different search query."
          />
        </div>
      ) : viewMode === "list" ? (
        <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest shadow-[0_2px_10px_rgba(5,45,22,0.04)]">
          <div className="admin-sticky-table">
            <table className="w-full min-w-[880px] text-left text-body-sm">
              <thead className="border-b border-outline-variant/60 bg-surface-container-low text-label-sm font-semibold uppercase tracking-wider text-outline">
                <tr>
                  <th className="px-5 py-3">CUSTOMER</th>
                  <th className="px-5 py-3">PHONE</th>
                  <th className="px-5 py-3">LOCATION</th>
                  <th className="px-5 py-3">ORDERS</th>
                  <th className="px-5 py-3 text-right">TOTAL SPENT (KSh)</th>
                  <th className="px-5 py-3 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/50">
                {pagedCustomers.map((customer) => (
                  <tr key={customer.id} className="transition-colors hover:bg-surface-container-low/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-container-high text-label-sm font-semibold text-on-surface">
                          {initials(customer.name)}
                        </span>
                        <div>
                          <p className="font-label-md font-semibold text-on-surface">{customer.name}</p>
                          <p className="text-label-sm text-outline">{customer.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-on-surface-variant">
                      {customer.phone}
                    </td>
                    <td className="px-5 py-3.5 text-on-surface-variant">{customer.location}</td>
                    <td className="px-5 py-3.5">
                      <Pill tone={customer.orders > 2 ? "forest" : "neutral"}>
                        {formatNumber(customer.orders)}{" "}
                        {customer.orders === 1 ? "order" : "orders"}
                      </Pill>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right font-label-md tabular-nums text-on-surface">
                      {formatNumber(customer.totalSpent)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedId(customer.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-label-sm font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                      >
                        <Eye size={14} />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={safePage}
            pageSize={serverPagination?.pageSize ?? CUSTOMERS_PAGE_SIZE}
            totalItems={serverPagination?.totalItems ?? customers.length}
            onPageChange={(next) => (serverPagination ? goToPage(next) : setPage(next))}
            itemLabel="customers"
          />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pagedCustomers.map((customer) => (
              <div
                key={customer.id}
                onClick={() => setSelectedId(customer.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedId(customer.id);
                  }
                }}
                className="group cursor-pointer rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 transition-all hover:border-primary/40 hover:shadow-[0_6px_22px_rgba(5,45,22,0.07)]"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-container-high text-label-sm font-semibold text-on-surface">
                    {initials(customer.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-sm text-on-surface group-hover:text-primary">
                      {customer.name}
                    </p>
                    <p className="truncate text-xs text-outline">{customer.email}</p>
                  </div>
                </div>
                <div className="mt-3 space-y-1 text-xs text-on-surface-variant">
                  <p>{customer.phone}</p>
                  <p className="truncate text-outline">{customer.location}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-outline-variant/40 pt-3">
                  <Pill tone={customer.orders > 2 ? "forest" : "neutral"}>
                    {formatNumber(customer.orders)}{" "}
                    {customer.orders === 1 ? "order" : "orders"}
                  </Pill>
                  <span className="font-semibold text-sm tabular-nums text-primary">
                    {formatKsh(customer.totalSpent)}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {totalPages > 1 ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest">
              <Pagination
                page={safePage}
                pageSize={serverPagination?.pageSize ?? CUSTOMERS_PAGE_SIZE}
                totalItems={serverPagination?.totalItems ?? customers.length}
                onPageChange={(next) => (serverPagination ? goToPage(next) : setPage(next))}
                itemLabel="customers"
              />
            </div>
          ) : null}
        </>
      )}

      {/* Customer Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.name ?? "Customer details"}
      >
        {selected ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-low p-4">
              <p className="text-body-sm text-on-surface-variant">Account Summary</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-label-sm text-outline">Email</p>
                  <p className="font-label-md text-on-surface">{selected.email}</p>
                </div>
                <div>
                  <p className="text-label-sm text-outline">Phone</p>
                  <p className="font-label-md text-on-surface">{selected.phone}</p>
                </div>
                <div>
                  <p className="text-label-sm text-outline">Location</p>
                  <p className="font-label-md text-on-surface">{selected.location}</p>
                </div>
                <div>
                  <p className="text-label-sm text-outline">Member Since</p>
                  <p className="font-label-md text-on-surface">{formatDate(selected.joinedAt)}</p>
                </div>
              </div>
            </div>

            <div className="flex justify-between rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-4">
              <div>
                <p className="text-label-sm text-outline">Completed Orders</p>
                <p className="font-headline text-headline-sm text-on-surface">{selected.orders}</p>
              </div>
              <div className="text-right">
                <p className="text-label-sm text-outline">Total Value</p>
                <p className="font-headline text-headline-sm text-primary">
                  {formatKsh(selected.totalSpent)}
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setSelectedId(null)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
