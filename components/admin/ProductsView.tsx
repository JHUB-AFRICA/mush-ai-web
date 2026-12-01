"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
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
import { formatKsh } from "@/lib/format";
import { relativeDate } from "@/lib/admin/format";
import type {
  AdminProduct,
  AdminProductSpec,
  AdminView,
  ProductStatus,
} from "@/lib/admin/types";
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
  { label: "IoT Sensor Kit", value: "/images/shop/iot-sensor-kit.jpg" },
  { label: "MushWine", value: "/images/shop/mushwine.jpeg" },
  { label: "Colonized Spawn", value: "/images/shop/spawn-colonized.jpg" },
  { label: "Agronomy Masterclass", value: "/images/shop/masterclass.jpg" },
];

export default function ProductsView({ data }: { data: AdminView }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | ProductStatus | "out_of_stock"
  >("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [deleteCandidate, setDeleteCandidate] = useState<AdminProduct | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [updating, startUpdating] = useTransition();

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
  }, [data.products, query, category, statusFilter, sortAsc]);

  const selected =
    data.products.find((product) => product.id === selectedId) ?? null;

  function showFeedback(msg: string) {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((current) => (current === msg ? null : current));
    }, 4500);
  }

  function registerCategory(newCat: string) {
    const clean = newCat.trim();
    if (!clean) return;
    setCustomCategories((prev) =>
      prev.includes(clean) ? prev : [...prev, clean],
    );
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
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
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
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(body?.error ?? "Could not delete item.");
        return;
      }
      setDeleteCandidate(null);
      if (selectedId === product.id) setSelectedId(null);
      showFeedback(`"${product.name}" was removed from the store.`);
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
            onClick={() => {
              setError(null);
              setAddModalOpen(true);
            }}
            className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 text-label-md font-semibold text-on-primary transition-colors hover:bg-primary/90 active:scale-[0.98]"
          >
            <Plus size={16} />
            Add product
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
                  e.target.value as "all" | ProductStatus | "out_of_stock",
                )
              }
            >
              <option value="all">All statuses</option>
              <option value="active">Active (Live on store)</option>
              <option value="draft">Draft (Hidden)</option>
              <option value="out_of_stock">Out of Stock</option>
            </Select>
          </div>

          <div className="flex items-center text-body-sm text-on-surface-variant">
            Showing {products.length} of {data.products.length} catalogue items
          </div>
        </div>
      </FilterCard>

      {/* Table Section */}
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
                              src={
                                product.image ||
                                "/images/shop/pumice-grow-kit.jpg"
                              }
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
                            <p className="text-xs text-outline">
                              <span className="font-mono">{product.sku}</span>
                              {product.unit ? ` · ${product.unit}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span className="inline-block whitespace-nowrap rounded-md bg-surface-container-low px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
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
                        <Pill
                          tone={
                            product.status === "active" ? "forest" : "neutral"
                          }
                        >
                          {product.status === "active" ? "Active" : "Draft"}
                        </Pill>
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-xs text-outline">
                        {relativeDate(product.createdAt)}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2 text-on-surface-variant">
                          {!isOutOfStock ? (
                            <button
                              type="button"
                              title="Mark this item as out of stock"
                              disabled={updating}
                              onClick={() => markOutOfStock(product)}
                              className="grid size-8 cursor-pointer place-items-center rounded-full bg-surface-container-low text-tertiary transition-all hover:scale-105 hover:bg-tertiary-fixed hover:text-tertiary"
                            >
                              <Ban size={14} />
                            </button>
                          ) : null}

                          <button
                            type="button"
                            title="Edit product details, image, pricing, and specs"
                            onClick={() => {
                              setError(null);
                              setSelectedId(product.id);
                            }}
                            className="grid size-8 cursor-pointer place-items-center rounded-full bg-surface-container-low text-on-surface transition-all hover:scale-105 hover:bg-surface-container"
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
                            className="grid size-8 cursor-pointer place-items-center rounded-full bg-surface-container-low text-outline transition-all hover:scale-105 hover:bg-error-container hover:text-error"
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
            showFeedback(`"${name}" was created and synced to the store.`);
            router.refresh();
          }}
          onError={setError}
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
            showFeedback(`"${name}" was updated on the live store.`);
            router.refresh();
          }}
          onError={setError}
          updating={updating}
          startUpdating={startUpdating}
        />
      ) : null}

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
                  Are you sure you want to remove &quot;{deleteCandidate.name}
                  &quot;?
                </p>
                <p className="mt-1 text-on-surface-variant">
                  This action cannot be undone. The item will be permanently
                  removed from the catalogue and live store.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-outline-variant/60 pt-4">
              <Button
                variant="ghost"
                onClick={() => setDeleteCandidate(null)}
                disabled={updating}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={updating}
                onClick={() => confirmDelete(deleteCandidate)}
                className="cursor-pointer"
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
  onError,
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
  onError: (message: string | null) => void;
  updating: boolean;
  startUpdating: (fn: () => Promise<void>) => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(
    product?.category ?? categories[0] ?? "Fresh Mushrooms",
  );
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const [sku, setSku] = useState(product?.sku ?? "");
  const [unit, setUnit] = useState(product?.unit ?? "500g Punnet");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [stock, setStock] = useState(product ? String(product.stock) : "20");
  const [isOutOfStock, setIsOutOfStock] = useState(
    product ? product.stock === 0 : false,
  );
  const [status, setStatus] = useState<ProductStatus>(
    product?.status ?? "active",
  );
  const [badge, setBadge] = useState(product?.badge ?? "Daily Harvest");
  const [badgeTone, setBadgeTone] = useState<"forest" | "ember">(
    product?.badgeTone ?? "forest",
  );
  const [cta, setCta] = useState<AdminProduct["cta"]>(
    product?.cta ?? "Add to Cart",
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
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleAddCategory() {
    const clean = newCategoryName.trim();
    if (!clean) {
      setLocalError("Please enter a category name.");
      return;
    }
    setLocalError(null);
    onCategoryCreated(clean);
    setCategory(clean);
    setNewCategoryName("");
    setAddingCategory(false);
  }

  async function uploadImageFile(file: File) {
    setLocalError(null);
    if (!file.type.startsWith("image/")) {
      setLocalError("Please select a valid image file (JPG, PNG, WebP, GIF).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLocalError("Image is larger than 5 MB. Please choose a smaller image.");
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
        setLocalError(body?.error ?? "Could not upload image.");
        return;
      }

      setImage(body.url);
      if (!imageAlt.trim() && name.trim()) {
        setImageAlt(name.trim());
      }
    } catch {
      setLocalError("Upload failed. Please try again.");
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
    setLocalError(null);
    const cleanName = name.trim();
    if (!cleanName) {
      setLocalError("Product name is required.");
      return;
    }

    const finalCategory = addingCategory
      ? newCategoryName.trim()
      : category.trim();
    if (!finalCategory) {
      setLocalError("Please select or create a category.");
      return;
    }

    const priceNum = Number(price);
    if (price.trim() === "" || isNaN(priceNum) || priceNum < 0) {
      setLocalError("Please enter a valid price (0 or greater).");
      return;
    }

    const stockNum = isOutOfStock ? 0 : Number(stock);
    if (isNaN(stockNum) || !Number.isInteger(stockNum) || stockNum < 0) {
      setLocalError("Stock must be a whole number of 0 or greater.");
      return;
    }

    const cleanImage = image.trim();
    if (
      !cleanImage ||
      (!cleanImage.startsWith("/") &&
        !cleanImage.startsWith("https://") &&
        !cleanImage.startsWith("http://"))
    ) {
      setLocalError(
        "Please upload an image or provide a valid image link (https://... or /images/...).",
      );
      return;
    }

    const cleanDescription = description.trim();
    if (!cleanDescription) {
      setLocalError("Short description is required for the store card.");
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
      name: cleanName,
      category: finalCategory,
      sku: sku.trim() || undefined,
      unit: unit.trim() || "Per Unit",
      price: priceNum,
      stock: stockNum,
      status,
      badge: badge.trim() || "Featured",
      badgeTone,
      cta,
      description: cleanDescription,
      longDescription: longDescription.trim() || undefined,
      features,
      specs: cleanedSpecs,
      image: cleanImage,
      imageAlt: imageAlt.trim() || cleanName,
    };

    onError(null);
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
        setLocalError(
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
        {localError ? (
          <div className="flex items-center gap-2 rounded-xl border border-error/25 bg-error-container/60 px-4 py-3 text-body-sm text-on-error-container">
            <AlertTriangle size={16} className="shrink-0 text-error" />
            <span>{localError}</span>
          </div>
        ) : null}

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
                  onClick={() => {
                    setAddingCategory((v) => !v);
                    setLocalError(null);
                  }}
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
              <Label htmlFor="prod-sku">SKU (Optional)</Label>
              <Input
                id="prod-sku"
                placeholder="Auto-generated if empty (e.g. SM-011)"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Inventory, Visibility & Store Badge */}
        <div className="space-y-4 border-t border-outline-variant/40 pt-5">
          <p className="text-xs font-bold uppercase tracking-wider text-outline">
            Inventory &amp; Storefront Display
          </p>

          <div className="grid gap-4 sm:grid-cols-3">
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
              <Label htmlFor="prod-cta">Store Button Label</Label>
              <Select
                id="prod-cta"
                value={cta}
                onChange={(e) =>
                  setCta(e.target.value as AdminProduct["cta"])
                }
              >
                <option value="Add to Cart">Add to Cart</option>
                <option value="Order Unit">Order Unit</option>
                <option value="Book Seat">Book Seat</option>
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="prod-badge">Badge Label</Label>
              <Input
                id="prod-badge"
                placeholder="e.g. Daily Harvest, Bestseller Strain"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="prod-badge-tone">Badge Color</Label>
              <Select
                id="prod-badge-tone"
                value={badgeTone}
                onChange={(e) =>
                  setBadgeTone(e.target.value as "forest" | "ember")
                }
              >
                <option value="forest">Forest Green (Standard)</option>
                <option value="ember">Warm Terracotta (Highlight)</option>
              </Select>
            </div>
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
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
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
                  className={`flex min-h-[144px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
                    dragging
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
                        className={`group relative overflow-hidden rounded-xl border-2 text-left transition-all cursor-pointer ${
                          selectedImg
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
                  <button
                    type="button"
                    title="Remove specification row"
                    onClick={() => removeSpecRow(idx)}
                    className="grid size-9 cursor-pointer place-items-center rounded-xl text-outline transition-colors hover:bg-error-container/50 hover:text-error"
                  >
                    <Trash2 size={14} />
                  </button>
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
