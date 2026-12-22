"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Check,
  Minus,
  Plus,
  Snowflake,
  Star,
} from "lucide-react";
import { formatKsh } from "@/lib/format";
import Stars from "../reviews/Stars";
import type { Product } from "@/lib/products";

interface ProductHeroProps {
  product: Product;
  qty: number;
  setQty: React.Dispatch<React.SetStateAction<number>>;
  added: boolean;
  handleAdd: () => void;
  avgRating: number;
  allReviews: { length: number } | { length: number; [key: string]: unknown };
  scrollToReviews: (e: React.MouseEvent) => void;
  categorySectionHref: string;
  inCartQty?: number;
}

export default function ProductHero({
  product,
  qty,
  setQty,
  added,
  handleAdd,
  avgRating,
  allReviews,
  scrollToReviews,
  inCartQty = 0,
}: ProductHeroProps) {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-12">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12">
        {/* Image Column */}
        <div className="relative flex flex-col min-h-[420px] lg:min-h-full overflow-hidden rounded-3xl border border-surface-container-high/60 bg-surface-container shadow-lg">
          <div className="relative flex-1 min-h-[380px] lg:min-h-full w-full">
            <Image
              src={product.image}
              alt={product.imageAlt}
              fill
              priority
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/60 via-black/25 to-transparent" />
          </div>

          {/* Rating Badge */}
          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-end pointer-events-none z-10">
            <span className="flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-on-surface shadow-md backdrop-blur-sm">
              <Star
                size={12}
                className="fill-secondary-container text-secondary-container"
                aria-hidden="true"
              />
              {avgRating.toFixed(1)}
              <span className="font-normal text-on-surface-variant">
                ({allReviews.length})
              </span>
            </span>
          </div>
        </div>

        {/* Details Column */}
        <div className="flex flex-col">

          {/* Title */}
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-on-surface sm:text-3xl lg:text-4xl">
            {product.name}
          </h1>

          {/* Rating row with anchor link to reviews */}
          <a
            href="#customer-reviews"
            onClick={scrollToReviews}
            className="mt-3 inline-flex items-center gap-2 w-fit group cursor-pointer"
          >
            <Stars rating={Math.round(avgRating)} />
            <span className="text-sm font-bold text-on-surface group-hover:text-primary transition-colors">
              {avgRating.toFixed(1)}
            </span>
            <span className="text-xs text-primary underline underline-offset-2 font-medium">
              ({allReviews.length} verified{" "}
              {allReviews.length === 1 ? "review" : "reviews"})
            </span>
          </a>

          {/* Price */}
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-black text-on-surface">
              {formatKsh(product.price)}
            </span>
            <span className="text-sm text-on-surface-variant font-medium">
              / {product.unit}
            </span>
          </div>

          {/* Feature highlights */}
          <div className="my-5 space-y-2 rounded-2xl border border-surface-container-high/60 bg-surface-container-low/60 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
              <Snowflake size={14} className="text-primary" />
              <span>Key Features &amp; Highlights</span>
            </div>
            <ul className="space-y-1.5 pl-1 text-xs text-on-surface-variant">
              {product.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check size={13} className="mt-0.5 shrink-0 text-primary" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Quantity + Add to Cart */}
          <div className="mt-auto border-t border-surface-container-high/80 pt-5">
            {typeof product.stock === "number" && (
              <p className="mb-2.5 text-xs font-medium text-on-surface-variant">
                {product.stock > 0
                  ? `${product.stock} available in stock`
                  : "Currently out of stock"}
              </p>
            )}
            <div className="flex items-center gap-3">
              <div
                className="flex items-center rounded-xl border border-surface-container-high bg-surface-container-lowest"
                role="group"
                aria-label="Quantity"
              >
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={qty <= 1 || product.stock === 0}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-3 hover:bg-surface-container transition-colors rounded-l-xl disabled:opacity-40"
                >
                  <Minus size={14} />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Item quantity"
                  value={qty}
                  disabled={product.stock === 0}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "");
                    if (!digits) {
                      setQty(1);
                      return;
                    }
                    const parsed = Number.parseInt(digits, 10);
                    const cap =
                      typeof product.stock === "number" && product.stock > 0
                        ? product.stock
                        : 999;
                    setQty(Math.max(1, Math.min(cap, parsed)));
                  }}
                  className="w-12 bg-transparent text-center text-sm font-bold text-on-surface outline-none"
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={
                    product.stock === 0 ||
                    (typeof product.stock === "number" && qty >= product.stock)
                  }
                  onClick={() =>
                    setQty((q) =>
                      typeof product.stock === "number"
                        ? Math.min(Math.max(1, product.stock), q + 1)
                        : q + 1,
                    )
                  }
                  className="p-3 hover:bg-surface-container transition-colors rounded-r-xl disabled:opacity-40"
                >
                  <Plus size={14} />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock === 0}
                onClick={handleAdd}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white shadow-xs transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${added ? "bg-primary" : "bg-secondary-container hover:bg-secondary text-on-secondary"}`}
              >
                {product.stock === 0 ? (
                  "Out of Stock"
                ) : added ? (
                  <>
                    <Check size={18} strokeWidth={3} />
                    {inCartQty > 0 ? "Cart Updated!" : "Added to Pickup Cart!"}
                  </>
                ) : inCartQty > 0 ? (
                  qty === inCartQty
                    ? `${inCartQty} in Cart (Set to ${qty})`
                    : `Update Cart to ${qty}`
                ) : (
                  `Add ${qty} to Pickup Cart`
                )}
              </button>
            </div>

            {added && (
              <div className="mt-2.5 flex items-center justify-between rounded-xl bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary">
                <span>{inCartQty > 0 ? "Cart updated!" : "Added to pickup cart!"}</span>
                <Link
                  href="/cart"
                  className="inline-flex items-center gap-1 font-bold underline hover:text-primary-container transition-colors"
                >
                  View Cart →
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
