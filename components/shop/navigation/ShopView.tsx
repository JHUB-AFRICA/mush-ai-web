"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import ShopHeader from "@/components/shop/navigation/ShopHeader";
import ProductCatalog from "@/components/shop/product/ProductCatalog";
import type { Product } from "@/lib/products";

function ShopContent({ products }: { products?: Product[] }) {
  const searchParams = useSearchParams();
  const qParam = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(qParam);

  useEffect(() => {
    if (!qParam) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setQuery(qParam);
    });
    return () => {
      active = false;
    };
  }, [qParam]);

  return (
    <>
      <ShopHeader query={query} setQuery={setQuery} />
      <ProductCatalog products={products} query={query} setQuery={setQuery} />
    </>
  );
}

export default function ShopView({ products }: { products?: Product[] }) {
  return (
    <Suspense fallback={null}>
      <ShopContent products={products} />
    </Suspense>
  );
}
