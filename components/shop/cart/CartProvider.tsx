"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { products as defaultProducts, type Product } from "@/lib/products";

export type CartLine = { id: string; qty: number };

type CartContextValue = {
  lines: CartLine[];
  catalogProducts: Product[];
  count: number;
  total: number;
  isOpen: boolean;
  add: (id: string, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clearCart: () => void;
  open: () => void;
  close: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = "smartmushroom_cart_v1";

export function CartProvider({
  children,
  products = defaultProducts,
}: {
  children: React.ReactNode;
  products?: Product[];
}) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const clampToStock = useCallback(
    (id: string, qty: number): number => {
      const product = products.find((p) => p.id === id);
      const cleanQty = Math.floor(Number.isFinite(qty) ? qty : 0);
      if (cleanQty <= 0) return 0;
      if (typeof product?.stock === "number") {
        if (product.stock <= 0) return 0;
        return Math.min(cleanQty, product.stock);
      }
      return cleanQty;
    },
    [products],
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const clamped = parsed
              .filter(
                (entry): entry is CartLine =>
                  entry &&
                  typeof entry.id === "string" &&
                  typeof entry.qty === "number",
              )
              .map((entry) => ({
                id: entry.id,
                qty: clampToStock(entry.id, entry.qty),
              }))
              .filter((entry) => entry.qty > 0);
            setLines(clamped);
          }
        }
      } catch {
        // ignore JSON errors or storage disabled
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [clampToStock]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // storage disabled
    }
  }, [lines, hydrated]);

  const add = useCallback(
    (id: string, qty = 1) => {
      setLines((prev) => {
        const existing = prev.find((l) => l.id === id);
        const nextQty = clampToStock(id, (existing?.qty ?? 0) + qty);
        if (nextQty <= 0) {
          return prev.filter((l) => l.id !== id);
        }
        if (existing) {
          return prev.map((l) => (l.id === id ? { ...l, qty: nextQty } : l));
        }
        return [...prev, { id, qty: nextQty }];
      });
    },
    [clampToStock],
  );

  const setQty = useCallback(
    (id: string, qty: number) => {
      setLines((prev) => {
        const nextQty = clampToStock(id, qty);
        if (nextQty <= 0) {
          return prev.filter((l) => l.id !== id);
        }
        const existing = prev.find((l) => l.id === id);
        if (existing) {
          return prev.map((l) => (l.id === id ? { ...l, qty: nextQty } : l));
        }
        return [...prev, { id, qty: nextQty }];
      });
    },
    [clampToStock],
  );

  const remove = useCallback(
    (id: string) => setLines((prev) => prev.filter((l) => l.id !== id)),
    [],
  );

  const clearCart = useCallback(() => setLines([]), []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((sum, l) => sum + l.qty, 0);
    const total = lines.reduce((sum, l) => {
      const product = products.find((p) => p.id === l.id);
      return sum + (product ? product.price * l.qty : 0);
    }, 0);
    return {
      lines,
      catalogProducts: products,
      count,
      total,
      isOpen,
      add,
      setQty,
      remove,
      clearCart,
      open,
      close,
    };
  }, [lines, products, isOpen, add, setQty, remove, clearCart, open, close]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
