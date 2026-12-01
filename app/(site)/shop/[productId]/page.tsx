import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { reviewsData } from "@/lib/products";
import {
  getStorefrontProductById,
  getStorefrontRelatedProducts,
} from "@/lib/admin/store";
import ProductDetailView from "@/components/shop/product/ProductDetailView";

export const dynamic = "force-dynamic";

// Generate dynamic metadata based on the live product
export async function generateMetadata({
  params,
}: {
  params: Promise<{ productId: string }>;
}): Promise<Metadata> {
  const { productId } = await params;
  const product = await getStorefrontProductById(productId);
  if (!product) {
    return { title: "Product Not Found | SmartMushroom" };
  }
  return {
    title: `${product.name} | SmartMushroom Shop`,
    description: product.description,
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  const product = await getStorefrontProductById(productId);

  if (!product) {
    notFound();
  }

  const related = await getStorefrontRelatedProducts(product, 3);
  const reviews = reviewsData[product.id] ?? [];

  return (
    <ProductDetailView
      product={product}
      relatedProducts={related}
      reviews={reviews}
    />
  );
}
