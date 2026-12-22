"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { Check, Maximize, Minus, Plus, Star, X } from "lucide-react";
import { formatKsh } from "@/lib/format";
import type { Product } from "@/lib/products";
import { useCart } from "../cart/CartProvider";

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const { lines, add, setQty } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const cartItem = lines.find((l) => l.id === product.id);
  const inCartQty = cartItem?.qty ?? 0;
  const maxStock = typeof product.stock === "number" ? product.stock : undefined;
  const outOfStock = maxStock !== undefined && maxStock <= 0;
  const atStockLimit = maxStock !== undefined && inCartQty >= maxStock;

  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPreviewOpen(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [previewOpen]);

  const handleOpenPreview = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPreviewOpen(true);
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (outOfStock) return;
    add(product.id, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  const handleIncrease = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (atStockLimit) return;
    setQty(product.id, inCartQty + 1);
  };

  const handleDecrease = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setQty(product.id, inCartQty - 1);
  };

  return (
    <>
      <Link
        href={`/shop/${product.id}`}
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-surface-container-high/80 bg-surface-container-lowest shadow-[0_2px_12px_rgba(35,25,22,0.04)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(35,25,22,0.08)]"
      >
        {/* Top Image Container */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-container">
          <Image
            src={product.image}
            alt={product.imageAlt}
            fill
            sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />

          {/* Quick View Image Button */}
          <button
            type="button"
            onClick={handleOpenPreview}
            aria-label={`View ${product.name} image`}
            title="View full image"
            className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white shadow-sm backdrop-blur-sm transition-colors hover:bg-black/85"
          >
            <Maximize size={12} aria-hidden="true" />
            <span>View</span>
          </button>

          {/* Review Badge */}
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-on-surface shadow-xs backdrop-blur-sm">
            <Star
              size={11}
              className="fill-secondary-container text-secondary-container"
              aria-hidden="true"
            />
            <span>{product.rating.toFixed(1)}</span>
            <span className="text-on-surface-variant font-normal">
              ({product.reviews.replace(/\s*reviews?/i, "")})
            </span>
          </span>
        </div>

        {/* Card Content */}
        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <h3 className="font-headline-sm text-base font-bold text-on-surface transition-colors group-hover:text-primary">
            {product.name}
          </h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-on-surface-variant">
            {product.description}
          </p>

          {/* Feature Box (soft-tinted rounded block from design) */}
          <div className="my-3 space-y-1.5 rounded-xl border border-surface-container-high/60 bg-surface-container-low/70 p-2.5 text-[11px] text-on-surface-variant">
            {product.features.slice(0, 2).map((feature) => (
              <div key={feature} className="flex items-start gap-2">
                <span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Check size={9} strokeWidth={3} />
                </span>
                <span className="line-clamp-1">{feature}</span>
              </div>
            ))}
          </div>

          {/* Footer Price & CTA */}
          <div className="mt-auto flex items-end justify-between gap-3 border-t border-surface-container-high/70 pt-3">
            <div>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-on-surface-variant/80">
                {product.unit}
              </span>
              <span className="font-headline-sm text-base sm:text-lg font-extrabold text-on-surface">
                {formatKsh(product.price)}
              </span>
            </div>

            {outOfStock ? (
              <span className="rounded-xl border border-surface-container-high bg-surface-container px-3.5 py-2 text-xs font-semibold text-on-surface-variant">
                Out of stock
              </span>
            ) : inCartQty > 0 ? (
              <div
                className="inline-flex items-center rounded-xl border border-primary/30 bg-primary/5 shadow-xs overflow-hidden"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={handleDecrease}
                  className="p-2 text-primary hover:bg-primary/10 transition-colors"
                >
                  <Minus size={13} />
                </button>
                <span className="px-2 text-xs font-bold text-primary min-w-[20px] text-center">
                  {inCartQty}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={atStockLimit}
                  onClick={handleIncrease}
                  className="p-2 text-primary hover:bg-primary/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus size={13} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAddToCart}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-all duration-150 active:scale-95 ${
                  justAdded
                    ? "bg-primary"
                    : "bg-secondary-container hover:bg-secondary text-on-secondary"
                }`}
              >
                {justAdded ? (
                  <>
                    <Check size={14} strokeWidth={3} />
                    Added!
                  </>
                ) : (
                  product.cta
                )}
              </button>
            )}
          </div>
        </div>
      </Link>

      {/* Fullscreen Image Lightbox Modal */}
      {previewOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${product.name} image preview`}
            onClick={() => setPreviewOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#121a15] shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close image preview"
                className="absolute top-3 right-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-on-surface"
              >
                <X size={18} />
              </button>

              <div className="relative aspect-[4/3] max-h-[72vh] w-full bg-black">
                <Image
                  src={product.image}
                  alt={product.imageAlt}
                  fill
                  sizes="(min-width: 768px) 768px, 95vw"
                  className="object-contain"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-3.5 text-white">
                <div>
                  <p className="font-headline text-sm font-bold sm:text-base">
                    {product.name}
                  </p>
                  <p className="text-xs text-white/70">
                    {formatKsh(product.price)} · {product.unit}
                  </p>
                </div>
                <Link
                  href={`/shop/${product.id}`}
                  onClick={() => setPreviewOpen(false)}
                  className="rounded-xl bg-secondary-container px-4 py-2 text-xs font-bold text-on-secondary transition-colors hover:bg-secondary"
                >
                  View Product Details
                </Link>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
