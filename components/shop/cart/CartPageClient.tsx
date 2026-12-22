"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCart } from "@/components/shop/cart/CartProvider";
import CartEmpty from "@/components/shop/cart/CartEmpty";
import Image from "next/image";
import { formatKsh } from "@/lib/format";
import { Plus, Minus, Trash2 } from "lucide-react";
import Breadcrumbs from "@/components/ui/breadcrumbs/Breadcrumbs";
import ProductCard from "@/components/shop/product/ProductCard";

export default function CartPageClient() {
  const router = useRouter();
  const { lines, catalogProducts: products, total, count, setQty, remove, clearCart } = useCart();
  const [draftQty, setDraftQty] = useState<Record<string, string>>({});
  const [stockNotice, setStockNotice] = useState<Record<string, string>>({});

  if (count === 0) {
    return <CartEmpty />;
  }

  const handleCheckout = () => {
    router.push("/checkout");
  };

  const clearDraft = (productId: string) => {
    setDraftQty((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  };

  const handleQtyInputChange = (
    productId: string,
    rawValue: string,
    maxStock?: number,
  ) => {
    const digitsOnly = rawValue.replace(/\D/g, "");
    if (digitsOnly === "") {
      setDraftQty((prev) => ({ ...prev, [productId]: "" }));
      setStockNotice((prev) => {
        const next = { ...prev };
        delete next[productId];
        return next;
      });
      return;
    }

    const parsed = Number.parseInt(digitsOnly, 10);
    if (Number.isNaN(parsed)) return;

    if (maxStock !== undefined && parsed > maxStock) {
      const clamped = Math.max(1, maxStock);
      setQty(productId, clamped);
      setDraftQty((prev) => ({ ...prev, [productId]: String(clamped) }));
      setStockNotice((prev) => ({
        ...prev,
        [productId]: `Maximum available stock is ${maxStock}.`,
      }));
      return;
    }

    setStockNotice((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });

    if (parsed >= 1) {
      setQty(productId, parsed);
    }
    setDraftQty((prev) => ({ ...prev, [productId]: String(parsed) }));
  };

  const handleQtyBlur = (
    productId: string,
    currentQty: number,
    maxStock?: number,
  ) => {
    const draft = draftQty[productId];
    if (draft === undefined) return;
    const parsed = Number.parseInt(draft, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setQty(productId, Math.max(1, currentQty));
    } else if (maxStock !== undefined && parsed > maxStock) {
      setQty(productId, Math.max(1, maxStock));
      setStockNotice((prev) => ({
        ...prev,
        [productId]: `Maximum available stock is ${maxStock}.`,
      }));
    } else {
      setQty(productId, parsed);
    }
    clearDraft(productId);
  };

  const handleStep = (
    productId: string,
    nextQty: number,
    maxStock?: number,
  ) => {
    clearDraft(productId);
    if (maxStock !== undefined && nextQty > maxStock) {
      setStockNotice((prev) => ({
        ...prev,
        [productId]: `Maximum available stock is ${maxStock}.`,
      }));
      setQty(productId, Math.max(1, maxStock));
      return;
    }
    setStockNotice((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setQty(productId, Math.max(1, nextQty));
  };

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/shop" },
    { label: "Shopping Cart" },
  ];

  const cartProductIds = new Set(lines.map(l => l.id));
  const suggestedProducts = products
    .filter(p => !cartProductIds.has(p.id))
    .slice(0, 4);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-12">
      <Breadcrumbs items={breadcrumbItems} />

      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-headline-xl text-2xl sm:text-3xl font-extrabold text-on-surface">
            Shopping Cart
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            {count} {count === 1 ? "item" : "items"} in your cart
          </p>
        </div>
        <button
          onClick={clearCart}
          className="text-sm text-secondary hover:text-on-secondary-fixed-variant font-medium transition-colors"
        >
          Clear Cart
        </button>
      </div>

      <div className="mb-12">
        <div className="mb-6">
          <div className="rounded-2xl border border-surface-container-high/80 bg-surface-container-lowest overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-surface-container-high/80">
              <h2 className="font-headline-sm text-base font-bold text-on-surface">
                Cart Items
              </h2>
            </div>
            <div className="divide-y divide-surface-container-high/60">
              {lines.map((line) => {
                const product = products.find((p) => p.id === line.id);
                if (!product) return null;
                const lineTotal = product.price * line.qty;
                const maxStock =
                  typeof product.stock === "number" ? product.stock : undefined;
                const atStockLimit =
                  maxStock !== undefined && line.qty >= maxStock;
                const inputValue =
                  draftQty[line.id] !== undefined
                    ? draftQty[line.id]
                    : String(line.qty);
                const notice = stockNotice[line.id];

                return (
                  <div key={line.id} className="p-4 sm:p-6 flex gap-4">
                    <div className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-xl bg-surface-container">
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between gap-2 mb-2">
                        <div>
                          <Link href={`/shop/${product.id}`} className="font-semibold text-on-surface hover:text-primary transition-colors">
                            {product.name}
                          </Link>
                          <p className="text-xs text-on-surface-variant mt-0.5">
                            {product.unit}
                            {maxStock !== undefined && (
                              <span className="ml-2 text-primary font-medium">
                                · {maxStock} in stock
                              </span>
                            )}
                          </p>
                        </div>
                        <button
                          onClick={() => remove(line.id)}
                          aria-label={`Remove ${product.name} from cart`}
                          className="text-on-surface-variant hover:text-secondary transition-colors p-1"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${product.name}`}
                              disabled={line.qty <= 1}
                              onClick={() =>
                                handleStep(line.id, line.qty - 1, maxStock)
                              }
                              className="w-8 h-8 rounded-lg border border-surface-container-high flex items-center justify-center hover:bg-surface-container transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Minus size={14} />
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`Quantity for ${product.name}`}
                              value={inputValue}
                              onChange={(e) =>
                                handleQtyInputChange(
                                  line.id,
                                  e.target.value,
                                  maxStock,
                                )
                              }
                              onBlur={() =>
                                handleQtyBlur(line.id, line.qty, maxStock)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.currentTarget.blur();
                                }
                              }}
                              className="h-8 w-14 rounded-lg border border-surface-container-high bg-surface-container-lowest text-center text-sm font-semibold text-on-surface outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                            />
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${product.name}`}
                              disabled={atStockLimit}
                              onClick={() =>
                                handleStep(line.id, line.qty + 1, maxStock)
                              }
                              className="w-8 h-8 rounded-lg border border-surface-container-high flex items-center justify-center hover:bg-surface-container transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                          {notice && (
                            <p className="mt-1 text-[11px] font-medium text-secondary">
                              {notice}
                            </p>
                          )}
                        </div>
                        <p className="font-bold text-on-surface">{formatKsh(lineTotal)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mb-6">
          <div className="rounded-2xl border border-surface-container-high/80 bg-surface-container-lowest p-5 shadow-sm">
            <h2 className="font-headline-sm text-base font-bold text-on-surface mb-4">
              Order Summary
            </h2>
            <div className="space-y-3 mb-4 text-sm">
              <div className="flex justify-between text-on-surface-variant">
                <span>Subtotal ({count} items)</span>
                <span>{formatKsh(total)}</span>
              </div>
              <div className="pt-3 border-t border-surface-container-high/80 flex justify-between text-base font-bold text-on-surface">
                <span>Total</span>
                <span>{formatKsh(total)}</span>
              </div>
            </div>
            <button
              onClick={handleCheckout}
              className="w-full rounded-xl bg-primary hover:bg-primary-container text-on-primary py-3 text-sm font-bold shadow-md transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        </div>
      </div>

      {suggestedProducts.length > 0 && (
        <div className="mt-12">
          <h2 className="font-headline-sm text-xl font-bold text-on-surface mb-6">
            You Might Also Like
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {suggestedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
