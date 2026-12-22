"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Ban,
  Eye,
  FolderPlus,
  ImageIcon,
  Link2,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { formatNumber } from "@/lib/format";
import { relativeDate } from "@/lib/admin/format";
import type { ServerPagination } from "@/lib/admin/pagination";
import { adminProductSchema } from "@/lib/schemas";
import type {
  AdminProduct,
  AdminProductSpec,
  AdminView,
  ProductStatus,
} from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import { useServerPagination } from "./useServerPagination";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FilterCard,
  Input,
  Label,
  Modal,
  PageHeader,
  Pagination,
  Pill,
  RowActionsMenu,
  Select,
  Tooltip,
} from "./ui";
import ProductDetailsModal from "./ProductDetailsModal";
import { useLiveNow } from "./useLiveNow";

const DEFAULT_CATEGORIES = [
  "Fresh Mushrooms",
  "Strains & Spawn",
  "Grow Kits & Structures",
  "By-products & Compost",
];

const SHOP_GALLERY_IMAGES = [
  { label: "Pumice Grow Kit", value: "/images/shop/pumice-grow-kit.jpg" },
  { label: "Modular Pumice Unit", value: "/images/shop/modular-pumice-unit.jpg" },
  { label: "Button Grain Spawn", value: "/images/shop/spawn-bag.jpg" },
  { label: "Jambo101 Oyster Spawn", value: "/images/shop/jambo.jpeg" },
  { label: "Mambo101 Oyster Spawn", value: "/images/shop/mambo.jpeg" },
  { label: "Fresh Button Mushrooms", value: "/images/shop/fresh-mushrooms.jpg" },
  { label: "Fresh Mushroom Punnets", value: "/images/shop/punnets.jpeg" },
  { label: "Substrate & Compost", value: "/images/shop/substrate-blocks.jpg" },
  { label: "IoT Sensor Kit", value: "/images/about/sensor-kit.png" },
  { label: "MushWine", value: "/images/shop/mushwine.jpeg" },
  { label: "Colonized Spawn", value: "/images/shop/spawn-colonized.jpg" },
  { label: "Agronomy Masterclass", value: "/images/shop/masterclass.jpg" },
];

const PRODUCTS_PAGE_SIZE = 10;

export default function ProductsView({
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
  const [category, setCategory] = useState("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | ProductStatus | "out_of_stock" | "low_stock"
  >("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [outOfStockCandidate, setOutOfStockCandidate] =
    useState<AdminProduct | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<AdminProduct | null>(
    null,
  );
  const [updating, startUpdating] = useTransition();
  const liveNow = useLiveNow(30_000);

  // Sync deep-links from Dashboard (?product=<id>, ?edit=<id>, ?status=<status>)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const productParam = params.get("product");
    const editParam = params.get("edit");
    const statusParam = params.get("status");

    queueMicrotask(() => {
      if (productParam && data.products.some((p) => p.id === productParam)) {
        setViewingId(productParam);
      } else if (editParam && data.products.some((p) => p.id === editParam)) {
        setSelectedId(editParam);
      }
      if (
        statusParam === "active" ||
        statusParam === "draft" ||
        statusParam === "out_of_stock" ||
        statusParam === "low_stock"
      ) {
        setStatusFilter(statusParam);
      }
    });
  }, [data.products]);

  const categories = useMemo(() => {
    const fromData = data.products.map((p) => p.category);
    return Array.from(
      new Set([...DEFAULT_CATEGORIES, ...fromData, ...customCategories]),
    ).sort();
  }, [data.products, customCategories]);

  const products = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.products
      .filter((product) => category === "all" || product.category === category)
      .filter((product) => {
        if (statusFilter === "all") return true;
        if (statusFilter === "out_of_stock") return product.stock === 0;
        if (statusFilter === "low_stock") {
          return product.stock <= data.settings.lowStockThreshold;
        }
        return product.status === statusFilter;
      })
      .filter((product) =>
        needle
          ? `${product.name} ${product.sku} ${product.category} ${product.description ?? ""}`
            .toLowerCase()
            .includes(needle)
          : true,
      )
      .sort((a, b) => {
        const diff = a.name.localeCompare(b.name);
        return sortAsc ? diff : -diff;
      });
  }, [data.products, data.settings.lowStockThreshold, query, category, statusFilter, sortAsc]);

  const totalPages = serverPagination
    ? serverPagination.totalPages
    : Math.max(1, Math.ceil(products.length / PRODUCTS_PAGE_SIZE));
  const safePage = serverPagination ? serverPagination.page : Math.min(page, totalPages);
  const pagedProducts = serverPagination
    ? products
    : products.slice(
      (safePage - 1) * PRODUCTS_PAGE_SIZE,
      safePage * PRODUCTS_PAGE_SIZE,
    );

  const selected =
    data.products.find((product) => product.id === selectedId) ?? null;
  const viewing =
    data.products.find((product) => product.id === viewingId) ?? null;

  function registerCategory(newCat: string) {
    const clean = newCat.trim();
    if (!clean) return;
    setCustomCategories((prev) =>
      prev.includes(clean) ? prev : [...prev, clean],
    );
  }

  function confirmMarkOutOfStock(product: AdminProduct) {
    const previousStock = product.stock;
    startUpdating(async () => {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: 0 }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(body?.error ?? "Could not update stock.");
        return;
      }
      setOutOfStockCandidate(null);
      toast.undoable(`"${product.name}" marked as Out of Stock.`, {
        tone: "warning",
        onUndo: async () => {
          await fetch(`/api/admin/products/${product.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ stock: previousStock }),
          });
          toast.info(`Restored "${product.name}" stock to ${formatNumber(previousStock)} units.`);
          router.refresh();
        },
      });
      router.refresh();
    });
  }

  function quickRestock(product: AdminProduct) {
    const previousStock = product.stock;
    startUpdating(async () => {
      const nextStock = previousStock + 10;
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: nextStock }),
      });
      if (!response.ok) {
        toast.error("Could not restock product.");
        return;
      }
      toast.undoable(`Restocked "${product.name}" to ${formatNumber(nextStock)} units.`, {
        tone: "success",
        onUndo: async () => {
          await fetch(`/api/admin/products/${product.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ stock: previousStock }),
          });
          toast.info(`Reverted "${product.name}" stock to ${formatNumber(previousStock)} units.`);
          router.refresh();
        },
      });
      router.refresh();
    });
  }

  function confirmDelete(product: AdminProduct) {
    const snapshot = { ...product };
    startUpdating(async () => {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(body?.error ?? "Could not delete item.");
        return;
      }
      setDeleteCandidate(null);
      if (selectedId === product.id) setSelectedId(null);
      if (viewingId === product.id) setViewingId(null);
      toast.undoable(`"${product.name}" was removed from the store.`, {
        tone: "warning",
        description: "Click Undo to restore this product.",
        onUndo: async () => {
          await fetch("/api/admin/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: snapshot.name,
              category: snapshot.category,
              unit: snapshot.unit,
              price: snapshot.price,
              stock: snapshot.stock,
              status: snapshot.status,
              cta: snapshot.cta,
              description: snapshot.description,
              longDescription: snapshot.longDescription,
              features: snapshot.features,
              specs: snapshot.specs,
              image: snapshot.image,
              imageAlt: snapshot.imageAlt,
            }),
          });
          toast.success(`Restored "${snapshot.name}" to the store.`);
          router.refresh();
        },
      });
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader
        title="Products"
        description="Create and edit storefront products, categories, pricing, and live inventory."
        actions={
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 text-label-md font-semibold text-on-primary transition-colors hover:bg-primary/90 active:scale-[0.98]"
          >
            <Plus size={16} />
            Add product
          </button>
        }
      />

      <FilterCard
        title="Filters"
        subtitle="Refine catalogue results"
        sortAsc={sortAsc}
        onToggleSort={() => setSortAsc(!sortAsc)}
        sortTitle={sortAsc ? "Sort A-Z" : "Sort Z-A"}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-3 text-outline"
              />
              <Input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, SKU, or description..."
                className="pl-9"
              />
            </div>
            <p className="mt-1 text-label-sm text-outline">
              Active items sync directly to the live store catalogue.
            </p>
          </div>

          <div>
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <p className="mt-1 text-label-sm text-outline">
              Filter by product category or service line.
            </p>
          </div>
        </div>

        <div className="grid gap-3 pt-3 sm:grid-cols-2">
          <div>
            <Select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as
                  | "all"
                  | ProductStatus
                  | "out_of_stock"
                  | "low_stock",
                )
              }
            >
              <option value="all">All statuses</option>
              <option value="active">Active (Live on store)</option>
              <option value="draft">Draft (Hidden)</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </Select>
          </div>

          <div className="flex items-center text-body-sm text-on-surface-variant">
            Showing {products.length} of {data.products.length} catalogue items
          </div>
        </div>
      </FilterCard>

      {/* Table or Floating Grid Section */}
      {products.length === 0 ? (
        <div className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.06)]">
          <EmptyState
            icon={Package}
            title="No products found"
            description="Try adjusting your filters or create a new product above."
          />
        </div>
      ) : viewMode === "list" ? (
        <div className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.06)]">
          <div className="admin-sticky-table">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-low text-label-sm font-semibold uppercase tracking-wider text-outline">
                <tr>
                  <th className="px-5 py-4">PRODUCT</th>
                  <th className="hidden px-4 py-4 md:table-cell">CATEGORY</th>
                  <th className="px-4 py-4 text-right">PRICE (KSh)</th>
                  <th className="px-4 py-4">STOCK</th>
                  <th className="hidden px-4 py-4 sm:table-cell">STATUS</th>
                  <th className="hidden px-4 py-4 xl:table-cell">UPDATED</th>
                  <th className="px-5 py-4 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30">
                {pagedProducts.map((product) => {
                  const isOutOfStock = product.stock === 0;

                  return (
                    <tr
                      key={product.id}
                      onClick={() => setViewingId(product.id)}
                      className="group cursor-pointer transition-all duration-150 hover:bg-surface-container-low/50"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setViewingId(product.id);
                            }}
                            aria-label={`View ${product.name} details`}
                            className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-xl bg-surface-container-low shadow-2xs ring-1 ring-outline-variant/30"
                          >
                            <Image
                              src={
                                product.image ||
                                "/images/shop/pumice-grow-kit.jpg"
                              }
                              alt={product.imageAlt || product.name}
                              fill
                              sizes="44px"
                              className="object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                          </button>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-on-surface transition-colors group-hover:text-primary group-hover:underline">
                              {product.name}
                            </p>
                            <p className="truncate text-xs text-outline">
                              <span className="font-mono">{product.sku}</span>
                              {product.unit ? ` · ${product.unit}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="hidden px-4 py-3.5 md:table-cell">
                        <span className="whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                          {product.category}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-on-surface">
                        {formatNumber(product.price)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        {isOutOfStock ? (
                          <Pill tone="danger">Out of Stock</Pill>
                        ) : (
                          <Pill
                            tone={
                              product.stock <= data.settings.lowStockThreshold
                                ? "ember"
                                : "forest"
                            }
                          >
                            {formatNumber(product.stock)} Units
                          </Pill>
                        )}
                      </td>

                      <td className="hidden whitespace-nowrap px-4 py-3.5 sm:table-cell">
                        <Pill
                          tone={
                            product.status === "active" ? "forest" : "neutral"
                          }
                        >
                          {product.status === "active" ? "Active" : "Draft"}
                        </Pill>
                      </td>

                      <td className="hidden whitespace-nowrap px-4 py-3.5 text-xs text-outline xl:table-cell">
                        {relativeDate(
                          product.updatedAt || product.createdAt,
                          liveNow ?? undefined,
                        )}
                      </td>

                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActionsMenu
                          label={`Actions for ${product.name}`}
                          items={[
                            {
                              label: "View details",
                              icon: Eye,
                              onClick: () => setViewingId(product.id),
                            },
                            {
                              label: "Edit product",
                              icon: Pencil,
                              onClick: () => setSelectedId(product.id),
                            },
                            ...(!isOutOfStock
                              ? [
                                {
                                  label: "Mark out of stock",
                                  icon: Ban,
                                  tone: "warning" as const,
                                  disabled: updating,
                                  onClick: () =>
                                    setOutOfStockCandidate(product),
                                },
                              ]
                              : [
                                {
                                  label: "Restock (+10 units)",
                                  icon: Plus,
                                  disabled: updating,
                                  onClick: () => quickRestock(product),
                                },
                              ]),
                            {
                              label: "Delete product",
                              icon: Trash2,
                              tone: "danger" as const,
                              disabled: updating,
                              onClick: () => setDeleteCandidate(product),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={safePage}
            pageSize={serverPagination?.pageSize ?? PRODUCTS_PAGE_SIZE}
            totalItems={serverPagination?.totalItems ?? products.length}
            onPageChange={(next) => (serverPagination ? goToPage(next) : setPage(next))}
            itemLabel="products"
          />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pagedProducts.map((product) => {
              const isLow =
                product.stock > 0 &&
                product.stock <= data.settings.lowStockThreshold;
              const isOut = product.stock === 0;
              return (
                <div
                  key={product.id}
                  onClick={() => setViewingId(product.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setViewingId(product.id);
                    }
                  }}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest transition-all hover:border-primary/40 hover:shadow-[0_6px_22px_rgba(5,45,22,0.07)]"
                >
                  <div className="relative h-36 w-full bg-surface-container-low">
                    <Image
                      src={product.image}
                      alt={product.imageAlt || product.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-medium text-outline">
                          {product.category}
                        </span>
                        <Pill tone={product.status === "active" ? "forest" : "neutral"}>
                          {product.status}
                        </Pill>
                      </div>
                      <h3 className="mt-1.5 font-semibold text-sm text-on-surface group-hover:text-primary">
                        {product.name}
                      </h3>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-outline-variant/40 pt-3">
                      <span className="font-semibold text-sm tabular-nums text-primary">
                        KSh {formatNumber(product.price)}
                      </span>
                      <Pill tone={isOut ? "danger" : isLow ? "warning" : "forest"}>
                        {isOut ? "Out of stock" : `${formatNumber(product.stock)} in stock`}
                      </Pill>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {totalPages > 1 ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest">
              <Pagination
                page={safePage}
                pageSize={serverPagination?.pageSize ?? PRODUCTS_PAGE_SIZE}
                totalItems={serverPagination?.totalItems ?? products.length}
                onPageChange={(next) => (serverPagination ? goToPage(next) : setPage(next))}
                itemLabel="products"
              />
            </div>
          ) : null}
        </>
      )}

      {/* Add Product Modal */}
      {addModalOpen ? (
        <ProductFormModal
          key="create-product"
          open={addModalOpen}
          mode="create"
          product={null}
          categories={categories}
          lowStockThreshold={data.settings.lowStockThreshold}
          onCategoryCreated={registerCategory}
          onClose={() => setAddModalOpen(false)}
          onSaved={(name) => {
            setAddModalOpen(false);
            toast.success(`"${name}" was created and synced to the store.`);
            router.refresh();
          }}
          updating={updating}
          startUpdating={startUpdating}
        />
      ) : null}

      {/* Edit Product Modal */}
      {selected ? (
        <ProductFormModal
          key={`edit-${selected.id}`}
          open={Boolean(selected)}
          mode="edit"
          product={selected}
          categories={categories}
          lowStockThreshold={data.settings.lowStockThreshold}
          onCategoryCreated={registerCategory}
          onClose={() => setSelectedId(null)}
          onSaved={(name) => {
            setSelectedId(null);
            toast.success(`"${name}" was updated on the live store.`);
            router.refresh();
          }}
          updating={updating}
          startUpdating={startUpdating}
        />
      ) : null}

      {/* View Product Details Modal */}
      <ProductDetailsModal
        product={viewing}
        lowStockThreshold={data.settings.lowStockThreshold}
        onClose={() => setViewingId(null)}
        onEdit={(product) => {
          setViewingId(null);
          setSelectedId(product.id);
        }}
        onMarkOutOfStock={(product) => {
          setViewingId(null);
          setOutOfStockCandidate(product);
        }}
        onDelete={(product) => {
          setViewingId(null);
          setDeleteCandidate(product);
        }}
        busy={updating}
      />

      {/* Mark Out of Stock Confirmation */}
      <ConfirmDialog
        open={Boolean(outOfStockCandidate)}
        onClose={() => setOutOfStockCandidate(null)}
        onConfirm={() => {
          if (outOfStockCandidate) confirmMarkOutOfStock(outOfStockCandidate);
        }}
        tone="warning"
        title="Mark Product Out of Stock"
        description={
          outOfStockCandidate ? (
            <>
              Set stock for{" "}
              <strong className="text-on-surface">
                &quot;{outOfStockCandidate.name}&quot;
              </strong>{" "}
              to <strong className="text-on-surface">0 units</strong>? Customers
              will not be able to add this item to their cart until you restock
              it.
            </>
          ) : null
        }
        confirmLabel={updating ? "Updating…" : "Yes, Mark Out of Stock"}
        busy={updating}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteCandidate)}
        onClose={() => setDeleteCandidate(null)}
        onConfirm={() => {
          if (deleteCandidate) confirmDelete(deleteCandidate);
        }}
        tone="danger"
        title="Confirm Removal"
        description={
          deleteCandidate ? (
            <>
              Are you sure you want to permanently remove{" "}
              <strong className="text-on-surface">
                &quot;{deleteCandidate.name}&quot;
              </strong>
              ? This action cannot be undone and will remove the item from the
              catalogue and live store.
            </>
          ) : null
        }
        confirmLabel={updating ? "Removing…" : "Yes, Remove Item"}
        busy={updating}
      />
    </>
  );
}

type ImageMode = "upload" | "link" | "gallery";

function ProductFormModal({
  open,
  mode,
  product,
  categories,
  lowStockThreshold,
  onCategoryCreated,
  onClose,
  onSaved,
  updating,
  startUpdating,
}: {
  open: boolean;
  mode: "create" | "edit";
  product: AdminProduct | null;
  categories: string[];
  lowStockThreshold: number;
  onCategoryCreated: (category: string) => void;
  onClose: () => void;
  onSaved: (name: string) => void;
  updating: boolean;
  startUpdating: (fn: () => Promise<void>) => void;
}) {
  const toast = useAdminToast();
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(
    product?.category ?? categories[0] ?? "Fresh Mushrooms",
  );
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const [unit, setUnit] = useState(product?.unit ?? "500g Punnet");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [stock, setStock] = useState(product ? String(product.stock) : "20");
  const [isOutOfStock, setIsOutOfStock] = useState(
    product ? product.stock === 0 : false,
  );
  const [status, setStatus] = useState<ProductStatus>(
    product?.status ?? "active",
  );
  const [cta, setCta] = useState<AdminProduct["cta"]>(
    product?.cta === "Book Seat" ? "Book Seat" : "Add to Cart",
  );
  const [description, setDescription] = useState(product?.description ?? "");
  const [longDescription, setLongDescription] = useState(
    product?.longDescription ?? "",
  );
  const [featuresText, setFeaturesText] = useState(
    (product?.features ?? []).join("\n"),
  );
  const [specs, setSpecs] = useState<AdminProductSpec[]>(
    product?.specs && product.specs.length > 0
      ? product.specs
      : [{ label: "", value: "" }],
  );

  // Image state (Dropbox upload, direct URL link, or existing shop gallery)
  const initialImage = product?.image || SHOP_GALLERY_IMAGES[0].value;
  const [image, setImage] = useState(initialImage);
  const [imageAlt, setImageAlt] = useState(product?.imageAlt ?? "");
  const [imageMode, setImageMode] = useState<ImageMode>(
    initialImage.startsWith("http") ? "link" : "upload",
  );
  const [dragging, setDragging] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleAddCategory() {
    const clean = newCategoryName.trim();
    if (!clean) {
      toast.error("Please enter a category name.");
      return;
    }
    onCategoryCreated(clean);
    setCategory(clean);
    setNewCategoryName("");
    setAddingCategory(false);
    toast.success(`Category "${clean}" added.`);
  }

  async function uploadImageFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (JPG, PNG, WebP, GIF).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image is larger than 5 MB. Please choose a smaller image.");
      return;
    }

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/uploads", {
        method: "POST",
        body: formData,
      });
      const body = (await response.json().catch(() => null)) as {
        url?: string;
        error?: string;
      } | null;

      if (!response.ok || !body?.url) {
        toast.error(body?.error ?? "Could not upload image.");
        return;
      }

      setImage(body.url);
      if (!imageAlt.trim() && name.trim()) {
        setImageAlt(name.trim());
      }
      toast.success("Product image uploaded.");
    } catch {
      toast.error("Upload failed. Please try again.");
    } finally {
      setUploadingImage(false);
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void uploadImageFile(file);
    }
    event.target.value = "";
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void uploadImageFile(file);
    }
  }

  function updateSpec(index: number, field: "label" | "value", value: string) {
    setSpecs((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)),
    );
  }

  function addSpecRow() {
    setSpecs((prev) => [...prev, { label: "", value: "" }]);
  }

  function removeSpecRow(index: number) {
    setSpecs((prev) => prev.filter((_, idx) => idx !== index));
  }

  function save() {
    const cleanName = name.trim();
    if (!cleanName) {
      toast.error("Product name is required.");
      return;
    }

    const finalCategory = addingCategory
      ? newCategoryName.trim()
      : category.trim();
    if (!finalCategory) {
      toast.error("Please select or create a category.");
      return;
    }

    const priceNum = Number(price);
    if (price.trim() === "" || isNaN(priceNum) || priceNum < 0) {
      toast.error("Please enter a valid price (0 or greater).");
      return;
    }

    const stockNum = isOutOfStock ? 0 : Number(stock);

    const parsed = adminProductSchema.safeParse({
      name: cleanName,
      category: finalCategory,
      sku: product?.sku || "SM-NEW",
      unit: unit.trim() || "Per Unit",
      price: priceNum,
      stock: stockNum,
      status,
      cta,
      description: description.trim(),
      longDescription: longDescription.trim() || undefined,
      image: image.trim(),
      imageAlt: imageAlt.trim() || cleanName,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check product details.");
      return;
    }

    const features = featuresText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const cleanedSpecs = specs
      .map((row) => ({ label: row.label.trim(), value: row.value.trim() }))
      .filter((row) => row.label && row.value);

    const payload = {
      name: parsed.data.name,
      category: parsed.data.category,
      unit: parsed.data.unit,
      price: parsed.data.price,
      stock: parsed.data.stock,
      status: parsed.data.status,
      cta: parsed.data.cta,
      description: parsed.data.description,
      longDescription: parsed.data.longDescription,
      features,
      specs: cleanedSpecs,
      image: parsed.data.image,
      imageAlt: parsed.data.imageAlt || parsed.data.name,
    };

    startUpdating(async () => {
      const endpoint =
        mode === "edit" && product
          ? `/api/admin/products/${product.id}`
          : "/api/admin/products";
      const method = mode === "edit" ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        toast.error(
          body?.error ??
          (mode === "edit"
            ? "Could not update product."
            : "Could not create product."),
        );
        return;
      }

      if (addingCategory && finalCategory) {
        onCategoryCreated(finalCategory);
      }
      onSaved(cleanName);
    });
  }

  const previewUrl =
    image.trim().startsWith("/") ||
      image.trim().startsWith("https://") ||
      image.trim().startsWith("http://")
      ? image.trim()
      : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === "edit" && product ? `Edit ${product.name}` : "Add New Product"}
      width="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Section 1: Core Product Identity */}
        <div className="space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-outline">
            Basic Information
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="prod-name">Product Name *</Label>
              <Input
                id="prod-name"
                placeholder="e.g. Fresh Gourmet Button Mushrooms"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            {/* Category Selector + Add New Category */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="prod-category"
                  className="text-label-md text-on-surface-variant"
                >
                  Category *
                </label>
                <button
                  type="button"
                  onClick={() => setAddingCategory((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  {addingCategory ? (
                    <>
                      <X size={13} /> Cancel new
                    </>
                  ) : (
                    <>
                      <FolderPlus size={13} /> New category
                    </>
                  )}
                </button>
              </div>

              {addingCategory ? (
                <div className="flex gap-2">
                  <Input
                    id="prod-new-category"
                    placeholder="e.g. Dried Mushrooms"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="primary"
                    onClick={handleAddCategory}
                    className="shrink-0 cursor-pointer"
                  >
                    Add
                  </Button>
                </div>
              ) : (
                <Select
                  id="prod-category"
                  value={category}
                  onChange={(e) => {
                    if (e.target.value === "__add_new__") {
                      setAddingCategory(true);
                    } else {
                      setCategory(e.target.value);
                    }
                  }}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="__add_new__">+ Add a new category...</option>
                </Select>
              )}
            </div>

            <div>
              <Label htmlFor="prod-unit">Unit / Pack Label *</Label>
              <Input
                id="prod-unit"
                placeholder="e.g. 500g Punnet, 5kg Spawn Bag, Farm Gate Price"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="prod-price">Price (KES) *</Label>
              <Input
                id="prod-price"
                type="number"
                min="0"
                placeholder="e.g. 1200"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="prod-stock">Stock Units *</Label>
              <Input
                id="prod-stock"
                type="number"
                min="0"
                disabled={isOutOfStock}
                value={isOutOfStock ? "0" : stock}
                onChange={(e) => setStock(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Inventory & Storefront Display */}
        <div className="space-y-4 border-t border-outline-variant/40 pt-5">
          <p className="text-xs font-bold uppercase tracking-wider text-outline">
            Inventory &amp; Storefront Display
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="prod-status">Visibility</Label>
              <Select
                id="prod-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProductStatus)}
              >
                <option value="active">Active — visible in store</option>
                <option value="draft">Draft — hidden from store</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="prod-cta">Store Button</Label>
              <Select
                id="prod-cta"
                value={cta}
                onChange={(e) =>
                  setCta(e.target.value as AdminProduct["cta"])
                }
              >
                <option value="Add to Cart">Add to Cart (Product)</option>
                <option value="Book Seat">Book Seat (Service)</option>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-low px-4 py-3">
            <label
              htmlFor="prod-oos-toggle"
              className="flex cursor-pointer items-center gap-3 text-body-sm font-medium text-on-surface"
            >
              <input
                id="prod-oos-toggle"
                type="checkbox"
                checked={isOutOfStock}
                onChange={(e) => {
                  setIsOutOfStock(e.target.checked);
                  if (e.target.checked) setStock("0");
                }}
                className="size-4 cursor-pointer rounded accent-primary"
              />
              Mark as Out of Stock (sets stock to 0)
            </label>
            <span className="hidden text-xs text-outline sm:inline">
              Low-stock alert at ≤ {lowStockThreshold} units
            </span>
          </div>
        </div>

        {/* Section 3: Product Image (Dropbox Upload + Image Link + Gallery) */}
        <div className="space-y-4 border-t border-outline-variant/40 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-outline">
              Product Image *
            </p>
            <div className="inline-flex rounded-xl bg-surface-container-low p-1">
              {(
                [
                  { id: "upload", label: "Upload / Drop", icon: UploadCloud },
                  { id: "link", label: "Image Link", icon: Link2 },
                  { id: "gallery", label: "Shop Gallery", icon: ImageIcon },
                ] as const
              ).map((tab) => {
                const TabIcon = tab.icon;
                const active = imageMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setImageMode(tab.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${active
                      ? "bg-primary text-on-primary shadow-2xs"
                      : "text-on-surface-variant hover:text-on-surface"
                      }`}
                  >
                    <TabIcon size={13} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
            <div>
              {imageMode === "upload" ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex min-h-[144px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition-all ${dragging
                    ? "border-primary bg-primary-fixed/40"
                    : "border-outline-variant bg-surface-container-low/60 hover:border-primary/60 hover:bg-surface-container-low"
                    }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  {uploadingImage ? (
                    <>
                      <Loader2
                        size={24}
                        className="animate-spin text-primary"
                      />
                      <p className="mt-2 text-sm font-semibold text-on-surface">
                        Uploading image…
                      </p>
                    </>
                  ) : (
                    <>
                      <span className="grid size-10 place-items-center rounded-xl bg-surface-container-lowest text-primary shadow-2xs">
                        <UploadCloud size={20} />
                      </span>
                      <p className="mt-2.5 text-sm font-semibold text-on-surface">
                        Drop an image here, or click to browse
                      </p>
                      <p className="mt-0.5 text-xs text-outline">
                        JPG, PNG, WebP, GIF or AVIF up to 5 MB
                      </p>
                    </>
                  )}
                </div>
              ) : null}

              {imageMode === "link" ? (
                <div className="space-y-3 rounded-2xl bg-surface-container-low/60 p-4">
                  <div>
                    <Label htmlFor="prod-image-url">Image URL or Path</Label>
                    <Input
                      id="prod-image-url"
                      placeholder="https://example.com/mushroom.jpg or /images/shop/spawn-bag.jpg"
                      value={image}
                      onChange={(e) => setImage(e.target.value)}
                    />
                    <p className="mt-1 text-label-sm text-outline">
                      Paste a direct image link or a local path under{" "}
                      <code>/images/shop/</code>.
                    </p>
                  </div>
                </div>
              ) : null}

              {imageMode === "gallery" ? (
                <div className="grid max-h-44 grid-cols-3 gap-2 overflow-y-auto rounded-2xl bg-surface-container-low/60 p-3 sm:grid-cols-4">
                  {SHOP_GALLERY_IMAGES.map((item) => {
                    const selectedImg = image === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                          setImage(item.value);
                          if (!imageAlt.trim()) setImageAlt(item.label);
                        }}
                        className={`group relative overflow-hidden rounded-xl border-2 text-left transition-all cursor-pointer ${selectedImg
                          ? "border-primary ring-2 ring-primary/20"
                          : "border-transparent hover:border-outline-variant"
                          }`}
                      >
                        <div className="relative aspect-square w-full bg-surface-container">
                          <Image
                            src={item.value}
                            alt={item.label}
                            fill
                            sizes="96px"
                            className="object-cover"
                          />
                        </div>
                        <span className="block truncate bg-surface-container-lowest px-1.5 py-1 text-[10px] font-semibold text-on-surface">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <div className="mt-3">
                <Label htmlFor="prod-image-alt">
                  Image Description (Alt text)
                </Label>
                <Input
                  id="prod-image-alt"
                  placeholder="Describe what appears in the photo"
                  value={imageAlt}
                  onChange={(e) => setImageAlt(e.target.value)}
                />
              </div>
            </div>

            {/* Live Image Preview */}
            <div className="flex flex-col">
              <span className="mb-1.5 text-label-md text-on-surface-variant">
                Live Preview
              </span>
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface-container-low sm:aspect-square">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt={imageAlt || name || "Product preview"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-3 text-center text-xs text-outline">
                    <ImageIcon size={20} className="mb-1 opacity-60" />
                    No image selected
                  </div>
                )}
              </div>
              {previewUrl ? (
                <p
                  className="mt-1.5 truncate text-[11px] font-mono text-outline"
                  title={previewUrl}
                >
                  {previewUrl}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        {/* Section 4: Descriptions, Features & Specs (Storefront Detail Page) */}
        <div className="space-y-4 border-t border-outline-variant/40 pt-5">
          <p className="text-xs font-bold uppercase tracking-wider text-outline">
            Storefront Copy &amp; Specifications
          </p>

          <div>
            <Label htmlFor="prod-short-desc">
              Short Description (Shop Card) *
            </Label>
            <textarea
              id="prod-short-desc"
              rows={2}
              placeholder="Concise 1-2 sentence summary shown on product cards..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-body-sm text-on-surface outline-none transition-all placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <Label htmlFor="prod-long-desc">
              Full Description (Product Page)
            </Label>
            <textarea
              id="prod-long-desc"
              rows={3}
              placeholder="Detailed overview, cultivation notes, storage or delivery details..."
              value={longDescription}
              onChange={(e) => setLongDescription(e.target.value)}
              className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-body-sm text-on-surface outline-none transition-all placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <Label htmlFor="prod-features">
              Key Highlights (One per line)
            </Label>
            <textarea
              id="prod-features"
              rows={3}
              placeholder={
                "Harvested at dawn, packed same-day\n4°C cold-chain maintained\nZero pesticide, organic substrate grown"
              }
              value={featuresText}
              onChange={(e) => setFeaturesText(e.target.value)}
              className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-body-sm text-on-surface outline-none transition-all placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary"
            />
            <p className="mt-1 text-label-sm text-outline">
              The first two highlights appear directly on shop catalogue cards.
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-label-md text-on-surface-variant">
                Technical Specifications
              </span>
              <button
                type="button"
                onClick={addSpecRow}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <Plus size={13} /> Add specification
              </button>
            </div>
            <div className="space-y-2">
              {specs.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[1fr_1.4fr_auto] items-center gap-2"
                >
                  <Input
                    placeholder="Label (e.g. Weight)"
                    value={row.label}
                    onChange={(e) => updateSpec(idx, "label", e.target.value)}
                  />
                  <Input
                    placeholder="Value (e.g. 5 kg per bag)"
                    value={row.value}
                    onChange={(e) => updateSpec(idx, "value", e.target.value)}
                  />
                  <Tooltip content="Remove specification row">
                    <button
                      type="button"
                      aria-label="Remove specification row"
                      onClick={() => removeSpecRow(idx)}
                      className="grid size-9 cursor-pointer place-items-center rounded-xl text-outline transition-colors hover:bg-secondary/10 hover:text-secondary"
                    >
                      <Trash2 size={14} />
                    </button>
                  </Tooltip>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-outline-variant/60 pt-4">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={updating || uploadingImage}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={save}
            disabled={updating || uploadingImage}
            className="cursor-pointer"
          >
            {updating
              ? "Saving…"
              : mode === "edit"
                ? "Save & Update Store"
                : "Publish to Store"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
