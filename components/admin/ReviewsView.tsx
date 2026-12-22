"use client";

import { useState } from "react";
import { Check, MessageSquare, Search, Star, Trash2 } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { useAdminToast } from "./AdminToast";
import { Card, ConfirmDialog, EmptyState, FilterCard, Input, PageHeader, Pill, StatCard, Tooltip } from "./ui";

type Review = {
  id: string;
  customerName: string;
  productName: string;
  rating: number;
  comment: string;
  status: "published" | "pending";
  date: string;
};

const INITIAL_REVIEWS: Review[] = [
  {
    id: "rev-1",
    customerName: "Amina Mwangi",
    productName: "Fresh Button Mushrooms (250g)",
    rating: 5,
    comment: "Incredibly fresh and firm mushrooms! Arrived within 3 hours in Nairobi. Will definitely be a regular customer.",
    status: "published",
    date: "Yesterday",
  },
  {
    id: "rev-2",
    customerName: "David Ochieng",
    productName: "Pumice Grow Room Kit",
    rating: 5,
    comment: "The thermal insulation is phenomenal. My substrate colonization was uniform and yield increased significantly.",
    status: "published",
    date: "3 days ago",
  },
  {
    id: "rev-3",
    customerName: "Grace Wanjiku",
    productName: "Mushroom Spawn (JAMBO101)",
    rating: 4,
    comment: "Very viable grain spawn, fast mycelial run. Good packaging from JKUAT lab.",
    status: "published",
    date: "5 days ago",
  },
  {
    id: "rev-4",
    customerName: "Kevin Kiprop",
    productName: "Fresh Button Mushrooms (1kg Bulk)",
    rating: 5,
    comment: "Clean, organic, no dirt or pests. Best quality button mushrooms we have bought for our restaurant.",
    status: "pending",
    date: "Just now",
  },
];

export default function ReviewsView() {
  const toast = useAdminToast();
  const [reviews, setReviews] = useState<Review[]>(INITIAL_REVIEWS);
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [deleteCandidate, setDeleteCandidate] = useState<Review | null>(null);

  const filtered = reviews.filter((r) => {
    const needle = query.toLowerCase();
    return (
      r.customerName.toLowerCase().includes(needle) ||
      r.productName.toLowerCase().includes(needle) ||
      r.comment.toLowerCase().includes(needle)
    );
  });

  const toggleStatus = (id: string) => {
    const target = reviews.find((r) => r.id === id);
    if (!target) return;
    const nextStatus = target.status === "published" ? "pending" : "published";
    setReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)),
    );
    toast.success(
      nextStatus === "published"
        ? `Published review from ${target.customerName}.`
        : `Unpublished review from ${target.customerName}.`,
    );
  };

  const deleteReview = (id: string) => {
    const target = reviews.find((r) => r.id === id);
    setReviews((prev) => prev.filter((r) => r.id !== id));
    toast.success(
      target
        ? `Deleted review from ${target.customerName}.`
        : "Review deleted.",
    );
  };

  return (
    <>
      <PageHeader
              title="Customer Reviews"
        description="Moderate customer product ratings, verified testimonials, and harvest feedback."
      />

      <div className="grid gap-5 sm:grid-cols-3 mb-6">
        <StatCard
          label="Overall Rating"
          value="4.8 / 5.0"
          hint="From verified buyers"
          icon={Star}
          tone="ember"
        />
        <StatCard
          label="Total Reviews"
          value={formatNumber(reviews.length)}
          hint="Published across storefront"
          icon={MessageSquare}
          tone="forest"
        />
        <StatCard
          label="Awaiting Approval"
          value={formatNumber(reviews.filter((r) => r.status === "pending").length)}
          hint="Pending store publish"
          icon={Check}
          tone="warning"
        />
      </div>

      <FilterCard
        title="Search Reviews"
        subtitle="Filter by reviewer, product, or keyword"
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      >
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-3 text-outline" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reviews..."
            className="pl-9"
          />
        </div>
      </FilterCard>

      {filtered.length === 0 ? (
        <Card className="overflow-hidden">
          <EmptyState
            title="No reviews match your query"
            description="Try searching with a different buyer or product name."
            icon={Star}
          />
        </Card>
      ) : viewMode === "list" ? (
        <Card className="divide-y divide-outline-variant/40 overflow-hidden">
          {filtered.map((rev) => (
            <div key={rev.id} className="p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-surface-container-low/40 transition-colors">
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-3">
                  <div className="flex text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        size={15}
                        fill={i < rev.rating ? "currentColor" : "none"}
                        className={i < rev.rating ? "text-amber-500" : "text-outline/30"}
                      />
                    ))}
                  </div>
                  <span className="font-semibold text-sm text-on-surface">{rev.customerName}</span>
                  <span className="text-xs text-outline">• {rev.date}</span>
                  <Pill tone={rev.status === "published" ? "forest" : "warning"}>
                    {rev.status}
                  </Pill>
                </div>
                <p className="text-xs font-semibold text-primary">{rev.productName}</p>
                <p className="text-sm text-on-surface-variant leading-relaxed">{rev.comment}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleStatus(rev.id)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    rev.status === "published"
                      ? "bg-surface-container-low text-on-surface hover:bg-surface-container"
                      : "bg-primary text-on-primary hover:bg-primary/90"
                  }`}
                >
                  {rev.status === "published" ? "Unpublish" : "Approve & Publish"}
                </button>
                <Tooltip content="Delete review">
                  <button
                    type="button"
                    aria-label="Delete review"
                    onClick={() => setDeleteCandidate(rev)}
                    className="cursor-pointer rounded-full p-2 text-outline hover:text-secondary hover:bg-secondary/10 transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </Tooltip>
              </div>
            </div>
          ))}
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((rev) => (
            <div
              key={rev.id}
              className="flex flex-col justify-between rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-[0_2px_10px_rgba(5,45,22,0.03)]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        size={14}
                        fill={i < rev.rating ? "currentColor" : "none"}
                        className={i < rev.rating ? "text-amber-500" : "text-outline/30"}
                      />
                    ))}
                  </div>
                  <Pill tone={rev.status === "published" ? "forest" : "warning"}>
                    {rev.status}
                  </Pill>
                </div>
                <p className="font-semibold text-sm text-on-surface">
                  {rev.customerName}{" "}
                  <span className="font-normal text-xs text-outline">· {rev.date}</span>
                </p>
                <p className="text-xs font-semibold text-primary">{rev.productName}</p>
                <p className="text-sm text-on-surface-variant leading-relaxed">{rev.comment}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-outline-variant/40 pt-3">
                <button
                  type="button"
                  onClick={() => toggleStatus(rev.id)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    rev.status === "published"
                      ? "bg-surface-container-low text-on-surface hover:bg-surface-container"
                      : "bg-primary text-on-primary hover:bg-primary/90"
                  }`}
                >
                  {rev.status === "published" ? "Unpublish" : "Approve & Publish"}
                </button>
                <button
                  type="button"
                  aria-label="Delete review"
                  onClick={() => setDeleteCandidate(rev)}
                  className="cursor-pointer rounded-full p-2 text-outline hover:text-secondary hover:bg-secondary/10 transition-colors"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteCandidate)}
        onClose={() => setDeleteCandidate(null)}
        onConfirm={() => {
          if (deleteCandidate) {
            deleteReview(deleteCandidate.id);
            setDeleteCandidate(null);
          }
        }}
        title="Delete Customer Review"
        description={
          deleteCandidate ? (
            <>
              Are you sure you want to permanently delete the review by{" "}
              <strong className="text-on-surface">
                {deleteCandidate.customerName}
              </strong>{" "}
              for{" "}
              <strong className="text-on-surface">
                {deleteCandidate.productName}
              </strong>
              ? This action cannot be undone.
            </>
          ) : null
        }
        confirmLabel="Yes, Delete Review"
      />
    </>
  );
}
