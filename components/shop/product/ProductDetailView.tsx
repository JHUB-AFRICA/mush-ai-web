"use client";

import { useEffect, useState } from "react";
import type { Product, ReviewItem } from "@/lib/products";
import { productReviewSchema } from "@/lib/schemas";
import { useCart } from "../cart/CartProvider";
import ProductBreadcrumbs from "../navigation/ProductBreadcrumbs";
import ProductHero from "../product/ProductHero";
import ProductSpecs from "../product/ProductSpecs";
import ProductReviews from "../reviews/ProductReviews";
import RelatedProducts from "../product/RelatedProducts";

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  reviews: ReviewItem[];
}

export default function ProductDetailView({
  product,
  relatedProducts,
  reviews: initialReviews,
}: ProductDetailViewProps) {
  const { lines, setQty: setCartQty } = useCart();
  const cartItem = lines.find((l) => l.id === product.id);
  const inCartQty = cartItem?.qty ?? 0;

  const [qty, setQty] = useState(inCartQty > 0 ? inCartQty : 1);
  const [added, setAdded] = useState(false);
  const [allReviews, setAllReviews] = useState<ReviewItem[]>(initialReviews);

  // Keep local qty in sync if cart changes
  useEffect(() => {
    if (inCartQty <= 0) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setQty(inCartQty);
    });
    return () => {
      active = false;
    };
  }, [inCartQty]);

  // Review submission form state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [newAuthor, setNewAuthor] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newRating, setNewRating] = useState(5);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [formSubmitted, setFormSubmitted] = useState(false);

  function handleAdd() {
    setCartQty(product.id, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setReviewError(null);

    const parsed = productReviewSchema.safeParse({
      author: newAuthor,
      location: newLocation,
      rating: newRating,
      title: newTitle,
      body: newBody,
    });
    if (!parsed.success) {
      setReviewError(
        parsed.error.issues[0]?.message ?? "Please check your review details.",
      );
      return;
    }

    try {
      const res = await fetch(`/api/products/${product.id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author: parsed.data.author,
          location: parsed.data.location || "Nairobi, Kenya",
          rating: parsed.data.rating,
          title: parsed.data.title,
          body: parsed.data.body,
        }),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
        setReviewError(errBody?.error ?? "Could not submit your review.");
        return;
      }

      const { review } = await res.json();
      setAllReviews((prev) => [review, ...prev]);
      setNewAuthor("");
      setNewLocation("");
      setNewRating(5);
      setNewTitle("");
      setNewBody("");
      setFormSubmitted(true);
      setTimeout(() => {
        setFormSubmitted(false);
        setShowReviewForm(false);
      }, 2000);
    } catch {
      setReviewError("Network error while submitting your review. Please try again.");
    }
  }

  // Calculate dynamic rating breakdown
  const avgRating =
    allReviews.length > 0
      ? allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length
      : product.rating;

  const ratingCounts = [5, 4, 3, 2, 1].map((n) => ({
    stars: n,
    count: allReviews.filter((r) => r.rating === n).length,
  }));

  const scrollToReviews = (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById("customer-reviews")?.scrollIntoView({ behavior: "smooth" });
  };

  const categorySectionHref =
    product.category === "Grow Kits & Structures"
      ? "/shop#services-we-offer"
      : "/shop#mushroom-sales";

  return (
    <div className="min-h-screen bg-surface">
      <ProductBreadcrumbs
        product={product}
        categorySectionHref={categorySectionHref}
      />

      <ProductHero
        product={product}
        qty={qty}
        setQty={setQty}
        added={added}
        handleAdd={handleAdd}
        avgRating={avgRating}
        allReviews={allReviews}
        scrollToReviews={scrollToReviews}
        categorySectionHref={categorySectionHref}
        inCartQty={inCartQty}
      />

      <ProductSpecs product={product} />

      <ProductReviews
        product={product}
        reviews={allReviews}
        showReviewForm={showReviewForm}
        setShowReviewForm={setShowReviewForm}
        newAuthor={newAuthor}
        setNewAuthor={setNewAuthor}
        newLocation={newLocation}
        setNewLocation={setNewLocation}
        newRating={newRating}
        setNewRating={setNewRating}
        newTitle={newTitle}
        setNewTitle={setNewTitle}
        newBody={newBody}
        setNewBody={setNewBody}
        formSubmitted={formSubmitted}
        setFormSubmitted={setFormSubmitted}
        reviewError={reviewError}
        handleReviewSubmit={handleReviewSubmit}
        avgRating={avgRating}
        ratingCounts={ratingCounts}
        allReviews={allReviews}
      />

      <RelatedProducts relatedProducts={relatedProducts} />
    </div>
  );
}
