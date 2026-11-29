"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { formatKsh } from "@/lib/format";
import { relativeDate } from "@/lib/admin/format";
import type { AdminProduct, AdminView, ProductStatus } from "@/lib/admin/types";
import {
  Button,
  EmptyState,
  FilterCard,
  Input,
  Label,
  Modal,
  PageHeader,
  Pill,
  Select,
} from "./ui";

const AVAILABLE_CATEGORIES = [
  "Fresh Mushrooms",
  "Strains & Spawn",
  "Grow Kits & Structures",
  "By-products & Compost",
  "Consultancy & Farm Services",
  "Training & Workshop Services",
];

const PRESET_IMAGES = [
  { label: "Pumice Grow Unit", value: "/images/product/pumice-1.jpg" },
  { label: "Grain Spawn", value: "/images/product/spawn-1.jpg" },
  { label: "Oyster Spawn", value: "/images/product/oyster-spawn-1.jpg" },
  { label: "Fresh Gourmet Button", value: "/images/product/fresh-button-1.jpg" },
  { label: "Compost & Substrate", value: "/images/product/compost-1.jpg" },
  { label: "IoT Sensor Kit", value: "/images/product/sensor-1.jpg" },
  { label: "Mushroom Wine", value: "/images/product/wine-1.jpg" },
  { label: "Punnets & Packaging", value: "/images/product/punnet-1.jpg" },
];

export default function ProductsView({ data }: { data: AdminView }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | ProductStatus | "out_of_stock">("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [deleteCandidate, setDeleteCandidate] = useState<AdminProduct | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [updating, startUpdating] = useTransition();

  const categories = useMemo(() => {
    const fromData = data.products.map((p) => p.category);
    return Array.from(new Set([...AVAILABLE_CATEGORIES, ...fromData])).sort();
  }, [data.products]);

  const products = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.products
      .filter((product) => category === "all" || product.category === category)
      .filter((product) => {
        if (statusFilter === "all") return true;
        if (statusFilter === "out_of_stock") return product.stock === 0;
        return product.status === statusFilter;
      })
      .filter((product) =>
        needle
          ? `${product.name} ${product.sku} ${product.category}`
              .toLowerCase()
              .includes(needle)
          : true,
      )
      .sort((a, b) => {
        const diff = a.name.localeCompare(b.name);
        return sortAsc ? diff : -diff;
      });
  }, [data.products, query, category, statusFilter, sortAsc]);

  const selected = data.products.find((product) => product.id === selectedId) ?? null;

  function showFeedback(msg: string) {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((current) => (current === msg ? null : current));
    }, 4500);
  }

  function markOutOfStock(product: AdminProduct) {
    setError(null);
    startUpdating(async () => {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: 0 }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Could not update stock.");
        return;
      }
      showFeedback(`"${product.name}" marked as Out of Stock.`);
      router.refresh();
    });
  }

  function confirmDelete(product: AdminProduct) {
    setError(null);
    startUpdating(async () => {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Could not delete item.");
        return;
      }
      setDeleteCandidate(null);
      if (selectedId === product.id) setSelectedId(null);
      showFeedback(`"${product.name}" was removed successfully.`);
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Products"
        description="Create and manage catalogue products and services for your store."
        actions={
          <button
            type="button"
            onClick={() => {
              setError(null);
              setAddModalOpen(true);
            }}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-label-md font-semibold uppercase tracking-wide text-on-primary transition-colors hover:bg-primary-container active:scale-[0.98]"
          >
            <Plus size={16} />
            Create new product
          </button>
        }
      />

      {feedback ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary-fixed px-4 py-3 text-body-sm text-on-primary-fixed shadow-xs">
          <CheckCircle2 size={18} className="shrink-0 text-primary" />
          <p className="font-label-md">{feedback}</p>
        </div>
      ) : null}

      {error ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-error/20 bg-error-container px-4 py-3 text-body-sm text-on-error-container shadow-xs">
          <AlertTriangle size={18} className="shrink-0 text-error" />
          <p className="font-label-md">{error}</p>
        </div>
      ) : null}

      <FilterCard
        title="Filters"
        subtitle="Refine catalogue results"
        sortAsc={sortAsc}
        onToggleSort={() => setSortAsc(!sortAsc)}
        sortTitle={sortAsc ? "Sort A-Z" : "Sort Z-A"}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-outline" />
              <Input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by title or description..."
                className="pl-9"
              />
            </div>
            <p className="mt-1 text-label-sm text-outline">
              Active items are visible in catalogue search.
            </p>
          </div>

          <div>
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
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
                setStatusFilter(e.target.value as "all" | ProductStatus | "out_of_stock")
              }
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="draft">Draft (Hidden)</option>
              <option value="out_of_stock">Out of Stock</option>
            </Select>
          </div>

          <div className="flex items-center text-body-sm text-on-surface-variant">
            Showing {products.length} of {data.products.length} catalogue items
          </div>
        </div>
      </FilterCard>

      {/* Table Section with soft elevation, rounded design, and clear tooltips */}
      <div className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.06)]">
        {products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products found"
            description="Try adjusting your filters or create a new product above."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="bg-surface-container-low text-xs font-semibold uppercase tracking-wider text-outline">
                <tr>
                  <th className="px-6 py-4">PRODUCT</th>
                  <th className="px-6 py-4">CATEGORY</th>
                  <th className="px-6 py-4">PRICE</th>
                  <th className="px-6 py-4">STOCK</th>
                  <th className="px-6 py-4">STATUS</th>
                  <th className="px-6 py-4">UPDATED</th>
                  <th className="px-6 py-4 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30">
                {products.map((product) => {
                  const isOutOfStock = product.stock === 0;

                  return (
                    <tr
                      key={product.id}
                      className="group transition-all duration-150 hover:bg-surface-container-low/50"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3.5">
                          <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-surface-container-low shadow-2xs">
                            <Image
                              src={product.image || "/images/product/pumice-1.jpg"}
                              alt={product.imageAlt || product.name}
                              fill
                              sizes="48px"
                              className="object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-on-surface">
                              {product.name}
                            </p>
                            <p className="text-xs text-outline font-mono">{product.sku}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span className="inline-block rounded-md bg-surface-container-low px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-on-surface-variant whitespace-nowrap">
                          {product.category}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 font-semibold text-on-surface">
                        {formatKsh(product.price)}
                      </td>

                      <td className="px-6 py-4">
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
                            {product.stock} Units
                          </Pill>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <Pill tone={product.status === "active" ? "forest" : "neutral"}>
                          {product.status === "active" ? "Active" : "Draft"}
                        </Pill>
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-xs text-outline">
                        {relativeDate(product.createdAt)}
                      </td>

                      {/* Action Icon cluster with gentle rounded pills and explicit hover tooltips */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2 text-on-surface-variant">
                          {!isOutOfStock ? (
                            <button
                              type="button"
                              title="Mark this item as out of stock"
                              disabled={updating}
                              onClick={() => markOutOfStock(product)}
                              className="grid size-8 place-items-center rounded-full bg-surface-container-low text-tertiary transition-all hover:bg-tertiary-fixed hover:text-tertiary hover:scale-105"
                            >
                              <Ban size={14} />
                            </button>
                          ) : null}

                          <button
                            type="button"
                            title="Edit product details, pricing, and stock"
                            onClick={() => {
                              setError(null);
                              setSelectedId(product.id);
                            }}
                            className="grid size-8 place-items-center rounded-full bg-surface-container-low text-on-surface transition-all hover:bg-surface-container hover:scale-105"
                          >
                            <Pencil size={14} />
                          </button>

                          <button
                            type="button"
                            title="Permanently remove product"
                            disabled={updating}
                            onClick={() => {
                              setError(null);
                              setDeleteCandidate(product);
                            }}
                            className="grid size-8 place-items-center rounded-full bg-surface-container-low text-outline transition-all hover:bg-error-container hover:text-error hover:scale-105"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Modal */}
      <ProductAddModal
        open={addModalOpen}
        categories={categories}
        onClose={() => setAddModalOpen(false)}
        onSaved={(name) => {
          setAddModalOpen(false);
          showFeedback(`"${name}" was created successfully.`);
          router.refresh();
        }}
        onError={setError}
        updating={updating}
        startUpdating={startUpdating}
      />

      {/* Edit Modal */}
      <ProductEditModal
        key={selected?.id ?? "none"}
        product={selected}
        lowStockThreshold={data.settings.lowStockThreshold}
        onClose={() => setSelectedId(null)}
        onSaved={(name) => {
          setSelectedId(null);
          showFeedback(`"${name}" was updated successfully.`);
          router.refresh();
        }}
        onError={setError}
        updating={updating}
        startUpdating={startUpdating}
      />

      {/* Delete Confirmation */}
      <Modal
        open={Boolean(deleteCandidate)}
        onClose={() => setDeleteCandidate(null)}
        title="Confirm Removal"
        width="max-w-md"
      >
        {deleteCandidate ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-error/20 bg-error-container/40 p-4 text-on-surface">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-error" />
              <div className="text-body-sm">
                <p className="font-semibold text-on-surface">
                  Are you sure you want to remove &quot;{deleteCandidate.name}&quot;?
                </p>
                <p className="mt-1 text-on-surface-variant">
                  This action cannot be undone. The item will be permanently removed from catalogue and store records.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-outline-variant/60 pt-4">
              <Button
                variant="ghost"
                onClick={() => setDeleteCandidate(null)}
                disabled={updating}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={updating}
                onClick={() => confirmDelete(deleteCandidate)}
              >
                {updating ? "Removing…" : "Yes, Remove Item"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}

function ProductAddModal({
  open,
  categories,
  onClose,
  onSaved,
  onError,
  updating,
  startUpdating,
}: {
  open: boolean;
  categories: string[];
  onClose: () => void;
  onSaved: (name: string) => void;
  onError: (message: string | null) => void;
  updating: boolean;
  startUpdating: (fn: () => Promise<void>) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState(categories[0] ?? "Fresh Mushrooms");
  const [customCategory, setCustomCategory] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("20");
  const [isOutOfStock, setIsOutOfStock] = useState(false);
  const [status, setStatus] = useState<ProductStatus>("active");
  const [badge, setBadge] = useState("New");
  const badgeTone = "forest" as const;
  const [image, setImage] = useState(PRESET_IMAGES[0].value);
  const [sku, setSku] = useState("");

  function save() {
    if (!name.trim()) {
      onError("Product or service name is required");
      return;
    }
    const finalCategory = category === "__custom__" ? customCategory.trim() : category;
    if (!finalCategory) {
      onError("Please select or specify a category");
      return;
    }

    const priceNum = Number(price);
    if (isNaN(priceNum) || priceNum < 0) {
      onError("Please provide a valid price (0 or greater)");
      return;
    }

    const stockNum = isOutOfStock ? 0 : Number(stock);
    if (isNaN(stockNum) || stockNum < 0) {
      onError("Stock must be 0 or a positive whole number");
      return;
    }

    onError(null);
    startUpdating(async () => {
      const response = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category: finalCategory,
          price: priceNum,
          stock: stockNum,
          status,
          badge,
          badgeTone,
          image,
          sku: sku.trim() || undefined,
        }),
      });

      const body = (await response.json().catch(() => null)) as {
        product?: AdminProduct;
        error?: string;
      } | null;

      if (!response.ok) {
        onError(body?.error ?? "Could not create product.");
        return;
      }

      onSaved(name.trim());
    });
  }

  return (
    <Modal open={open} onClose={onClose} title="Add Product or Service" width="max-w-xl">
      <div className="space-y-4">
        <div>
          <Label htmlFor="new-product-name">Product / Service Name *</Label>
          <Input
            id="new-product-name"
            placeholder="e.g. Shiitake Liquid Culture or Farm Setup Service"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="new-product-category">Category *</Label>
            <Select
              id="new-product-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="__custom__">+ Add Custom Category</option>
            </Select>
          </div>

          {category === "__custom__" ? (
            <div>
              <Label htmlFor="new-custom-category">Custom Category Name</Label>
              <Input
                id="new-custom-category"
                placeholder="Enter category name"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
              />
            </div>
          ) : (
            <div>
              <Label htmlFor="new-product-sku">SKU (Optional)</Label>
              <Input
                id="new-product-sku"
                placeholder="Auto-generated if empty"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="new-product-price">Price (KES) *</Label>
            <Input
              id="new-product-price"
              type="number"
              min="0"
              placeholder="e.g. 1500"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="new-product-stock">Stock Units *</Label>
            <Input
              id="new-product-stock"
              type="number"
              min="0"
              disabled={isOutOfStock}
              value={isOutOfStock ? "0" : stock}
              onChange={(e) => setStock(e.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-low p-3">
          <input
            id="mark-out-of-stock-toggle"
            type="checkbox"
            checked={isOutOfStock}
            onChange={(e) => setIsOutOfStock(e.target.checked)}
            className="size-4 rounded accent-primary"
          />
          <label
            htmlFor="mark-out-of-stock-toggle"
            className="cursor-pointer text-body-sm font-medium text-on-surface"
          >
            Mark as Out of Stock initially (Stock will be 0)
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="new-product-status">Visibility Status</Label>
            <Select
              id="new-product-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProductStatus)}
            >
              <option value="active">Active — visible in store</option>
              <option value="draft">Draft — hidden from store</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="new-product-badge">Badge Label</Label>
            <Input
              id="new-product-badge"
              placeholder="e.g. Featured, Bestseller"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="new-product-image">Select Product Image</Label>
          <Select
            id="new-product-image"
            value={image}
            onChange={(e) => setImage(e.target.value)}
          >
            {PRESET_IMAGES.map((img) => (
              <option key={img.value} value={img.value}>
                {img.label} ({img.value})
              </option>
            ))}
          </Select>
        </div>

        <div className="flex justify-end gap-2 border-t border-outline-variant/60 pt-4">
          <Button variant="ghost" onClick={onClose} disabled={updating}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} disabled={updating}>
            {updating ? "Saving…" : "Save Product / Service"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ProductEditModal({
  product,
  lowStockThreshold,
  onClose,
  onSaved,
  onError,
  updating,
  startUpdating,
}: {
  product: AdminProduct | null;
  lowStockThreshold: number;
  onClose: () => void;
  onSaved: (name: string) => void;
  onError: (message: string | null) => void;
  updating: boolean;
  startUpdating: (fn: () => Promise<void>) => void;
}) {
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [stock, setStock] = useState(product ? String(product.stock) : "");
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "active");
  const [isOutOfStock, setIsOutOfStock] = useState(product ? product.stock === 0 : false);

  function save() {
    if (!product) return;
    const finalStock = isOutOfStock ? 0 : Number(stock);
    if (isNaN(finalStock) || finalStock < 0) {
      onError("Stock must be 0 or more");
      return;
    }
    const finalPrice = Number(price);
    if (isNaN(finalPrice) || finalPrice < 0) {
      onError("Price cannot be negative");
      return;
    }

    onError(null);
    startUpdating(async () => {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          price: finalPrice,
          stock: finalStock,
          status,
        }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        onError(body?.error ?? "Could not update the product.");
        return;
      }
      onSaved(product.name);
    });
  }

  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title={product ? `Edit ${product.name}` : "Edit product"}
    >
      {product ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl bg-surface-container-low p-3">
            <span className="relative size-12 overflow-hidden rounded-lg">
              <Image
                src={product.image || "/images/product/pumice-1.jpg"}
                alt={product.imageAlt || product.name}
                fill
                sizes="48px"
                className="object-cover"
              />
            </span>
            <div>
              <p className="font-semibold text-on-surface">{product.name}</p>
              <p className="text-label-sm text-outline">
                {product.category} · {product.sku}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="product-price">Price (KES)</Label>
              <Input
                id="product-price"
                type="number"
                min="0"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="product-stock">Stock units</Label>
              <Input
                id="product-stock"
                type="number"
                min="0"
                disabled={isOutOfStock}
                value={isOutOfStock ? "0" : stock}
                onChange={(event) => setStock(event.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-low p-3">
            <input
              id="edit-mark-out-of-stock-toggle"
              type="checkbox"
              checked={isOutOfStock}
              onChange={(e) => {
                setIsOutOfStock(e.target.checked);
                if (e.target.checked) setStock("0");
              }}
              className="size-4 rounded accent-primary"
            />
            <label
              htmlFor="edit-mark-out-of-stock-toggle"
              className="cursor-pointer text-body-sm font-medium text-on-surface"
            >
              Mark item as Out of Stock (sets stock to 0)
            </label>
          </div>

          <div>
            <Label htmlFor="product-status">Visibility</Label>
            <Select
              id="product-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as ProductStatus)}
            >
              <option value="active">Active — visible in store</option>
              <option value="draft">Draft — hidden from store</option>
            </Select>
          </div>

          <p className="text-body-sm text-on-surface-variant">
            Low-stock warning triggers at {lowStockThreshold} units or fewer.
          </p>

          <div className="flex justify-end gap-2 border-t border-outline-variant/60 pt-4">
            <Button variant="ghost" onClick={onClose} disabled={updating}>
              Cancel
            </Button>
            <Button variant="primary" onClick={save} disabled={updating}>
              {updating ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
