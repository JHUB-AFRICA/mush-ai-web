"use client";

import Image from "next/image";
import Link from "next/link";
import { Ban, Check, ExternalLink, Package, Pencil, Trash2 } from "lucide-react";
import { formatKsh, formatNumber } from "@/lib/format";
import { formatDate, relativeDate } from "@/lib/admin/format";
import type { AdminProduct } from "@/lib/admin/types";
import { Button, Modal, Pill } from "./ui";
import { useLiveNow } from "./useLiveNow";

export default function ProductDetailsModal({
  product,
  lowStockThreshold,
  onClose,
  onEdit,
  onMarkOutOfStock,
  onDelete,
  busy = false,
}: {
  product: AdminProduct | null;
  lowStockThreshold: number;
  onClose: () => void;
  onEdit?: (product: AdminProduct) => void;
  onMarkOutOfStock?: (product: AdminProduct) => void;
  onDelete?: (product: AdminProduct) => void;
  busy?: boolean;
}) {
  const liveNow = useLiveNow(30_000);
  if (!product) return null;

  const isOutOfStock = product.stock === 0;
  const isLowStock = product.stock > 0 && product.stock <= lowStockThreshold;

  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title={product.name}
      width="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Top Hero: Full Image + Core Metrics */}
        <div className="grid gap-5 sm:grid-cols-[200px_1fr]">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface-container-low sm:aspect-square">
            <Image
              src={product.image || "/images/shop/pumice-grow-kit.jpg"}
              alt={product.imageAlt || product.name}
              fill
              sizes="220px"
              className="object-cover"
            />
          </div>

          <div className="flex flex-col justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={product.status === "active" ? "forest" : "neutral"}>
                  {product.status === "active" ? "Active" : "Draft"}
                </Pill>
                <Pill
                  tone={
                    isOutOfStock ? "danger" : isLowStock ? "ember" : "forest"
                  }
                >
                  {isOutOfStock
                    ? "Out of Stock"
                    : `${formatNumber(product.stock)} in stock`}
                </Pill>
                <span className="rounded-md bg-surface-container-low px-2 py-0.5 font-mono text-[11px] font-semibold text-outline">
                  {product.sku}
                </span>
              </div>

              <p className="mt-3 font-headline text-2xl font-bold tabular-nums text-primary">
                {formatKsh(product.price)}
                <span className="ml-1.5 font-sans text-xs font-medium text-outline">
                  / {product.unit}
                </span>
              </p>

              <p className="mt-2 text-body-sm leading-relaxed text-on-surface-variant">
                {product.description}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl border border-outline-variant/40 bg-surface-container-low/70 p-3 text-center">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-outline">
                  Category
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold text-on-surface">
                  {product.category}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-outline">
                  Total Sold
                </p>
                <p className="mt-0.5 text-xs font-bold tabular-nums text-on-surface">
                  {formatNumber(product.sales)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-outline">
                  {product.updatedAt ? "Last Updated" : "Added"}
                </p>
                <p
                  title={formatDate(product.updatedAt || product.createdAt)}
                  className="mt-0.5 text-xs font-semibold text-on-surface"
                >
                  {relativeDate(
                    product.updatedAt || product.createdAt,
                    liveNow ?? undefined,
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Highlights & Specs */}
        {product.features && product.features.length > 0 ? (
          <div className="rounded-xl border border-outline-variant/40 bg-surface-container-low/50 p-4">
            <p className="mb-2 text-label-sm font-semibold uppercase tracking-wider text-outline">
              Key Highlights
            </p>
            <ul className="grid gap-1.5 text-xs text-on-surface-variant sm:grid-cols-2">
              {product.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check size={13} className="mt-0.5 shrink-0 text-primary" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {product.specs && product.specs.length > 0 ? (
          <div className="rounded-xl border border-outline-variant/40 p-4">
            <p className="mb-2 text-label-sm font-semibold uppercase tracking-wider text-outline">
              Specifications
            </p>
            <dl className="grid gap-2 text-xs sm:grid-cols-2">
              {product.specs.map((spec) => (
                <div
                  key={`${spec.label}-${spec.value}`}
                  className="flex justify-between gap-2 rounded-lg bg-surface-container-low/60 px-3 py-2"
                >
                  <dt className="text-outline">{spec.label}</dt>
                  <dd className="font-semibold text-on-surface">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/50 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {product.status === "active" ? (
              <Link
                href={`/shop/${product.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-outline-variant px-3 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
              >
                <ExternalLink size={13} />
                View on Storefront
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-outline">
                <Package size={13} />
                Draft (hidden from storefront)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onMarkOutOfStock && !isOutOfStock ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => onMarkOutOfStock(product)}
                className="cursor-pointer"
              >
                <Ban size={13} />
                Out of Stock
              </Button>
            ) : null}
            {onEdit ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() => onEdit(product)}
                className="cursor-pointer"
              >
                <Pencil size={13} />
                Edit Product
              </Button>
            ) : (
              <Link
                href={`/admin/products?product=${encodeURIComponent(product.id)}`}
                onClick={onClose}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-primary px-3 text-label-sm font-semibold text-on-primary transition-colors hover:bg-primary-container"
              >
                <Pencil size={13} />
                Manage in Catalogue
              </Link>
            )}
            {onDelete ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={busy}
                onClick={() => onDelete(product)}
                className="cursor-pointer"
              >
                <Trash2 size={13} />
                Delete
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </Modal>
  );
}
