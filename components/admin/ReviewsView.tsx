"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Eye,
  MoreVertical,
  Plus,
  Search,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";
import { adminReviewSchema } from "@/lib/schemas";
import { useAdminToast } from "./AdminToast";
import {
  Button,
  ConfirmDialog,
  DataTableContainer,
  EmptyState,
  FilterCard,
  Input,
  Label,
  Modal,
  PageHeader,
  Pill,
  Select,
  Tooltip,
} from "./ui";

type Review = {
  id: string;
  customerName: string;
  customerEmail: string;
  productName: string;
  rating: number;
  comment: string;
  status: "approved" | "pending";
  submittedAt: string; // YYYY-MM-DD
  submittedLabel: string;
};

const INITIAL_REVIEWS: Review[] = [
  {
    id: "rev-1",
    customerName: "Amina Mwangi",
    customerEmail: "amina.mwangi@gmail.com",
    productName: "Fresh Button Mushrooms (250g)",
    rating: 5,
    comment:
      "Incredibly fresh and firm mushrooms! Arrived within 3 hours in Nairobi. Will definitely be a regular customer.",
    status: "approved",
    submittedAt: "2026-12-21",
    submittedLabel: "Dec 21, 2026",
  },
  {
    id: "rev-2",
    customerName: "David Ochieng",
    customerEmail: "david.ochieng@gmail.com",
    productName: "Pumice Grow Room Kit",
    rating: 5,
    comment:
      "The thermal insulation is phenomenal. My substrate colonization was uniform and yield increased significantly.",
    status: "approved",
    submittedAt: "2026-12-19",
    submittedLabel: "Dec 19, 2026",
  },
  {
    id: "rev-3",
    customerName: "Grace Wanjiku",
    customerEmail: "grace.wanjiku@yahoo.com",
    productName: "Mushroom Spawn (JAMBO101)",
    rating: 4,
    comment:
      "Very viable grain spawn, fast mycelial run. Good packaging from JKUAT lab.",
    status: "approved",
    submittedAt: "2026-12-17",
    submittedLabel: "Dec 17, 2026",
  },
  {
    id: "rev-4",
    customerName: "Kevin Kiprop",
    customerEmail: "kevin.kiprop@gmail.com",
    productName: "Fresh Button Mushrooms (1kg Bulk)",
    rating: 5,
    comment:
      "Clean, organic, no dirt or pests. Best quality button mushrooms we have bought for our restaurant.",
    status: "pending",
    submittedAt: "2026-12-22",
    submittedLabel: "Dec 22, 2026",
  },
];

export default function ReviewsView() {
  const toast = useAdminToast();
  const [reviews, setReviews] = useState<Review[]>(INITIAL_REVIEWS);
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [approvalFilter, setApprovalFilter] = useState<"all" | "approved" | "pending">("all");
  const [ratingFilter, setRatingFilter] = useState<"all" | "5" | "4" | "3" | "2" | "1">("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  const [viewingReview, setViewingReview] = useState<Review | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Review | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Add Review Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newProduct, setNewProduct] = useState("");
  const [newRating, setNewRating] = useState("5");
  const [newComment, setNewComment] = useState("");

  useEffect(() => {
    if (!openMenuId) return;
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [openMenuId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return reviews
      .filter((r) => (approvalFilter === "all" ? true : r.status === approvalFilter))
      .filter((r) => (ratingFilter === "all" ? true : String(r.rating) === ratingFilter))
      .filter((r) => (dateFilter ? r.submittedAt === dateFilter : true))
      .filter((r) =>
        needle
          ? `${r.customerName} ${r.customerEmail} ${r.productName} ${r.comment}`
              .toLowerCase()
              .includes(needle)
          : true,
      )
      .sort((a, b) => {
        const diff = a.submittedAt.localeCompare(b.submittedAt);
        return sortAsc ? diff : -diff;
      });
  }, [reviews, query, dateFilter, approvalFilter, ratingFilter, sortAsc]);

  const toggleStatus = (id: string) => {
    setOpenMenuId(null);
    const target = reviews.find((r) => r.id === id);
    if (!target) return;
    const nextStatus = target.status === "approved" ? "pending" : "approved";
    setReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)),
    );
    if (viewingReview?.id === id) {
      setViewingReview({ ...target, status: nextStatus });
    }
    toast.success(
      nextStatus === "approved"
        ? `Approved review from ${target.customerName}.`
        : `Moved review from ${target.customerName} to pending.`,
    );
  };

  const deleteReview = (id: string) => {
    setOpenMenuId(null);
    const target = reviews.find((r) => r.id === id);
    setReviews((prev) => prev.filter((r) => r.id !== id));
    if (viewingReview?.id === id) setViewingReview(null);
    toast.success(
      target ? `Deleted review from ${target.customerName}.` : "Review deleted.",
    );
  };

  function handleAddReview(event: React.FormEvent) {
    event.preventDefault();
    const parsed = adminReviewSchema.safeParse({
      customerName: newName,
      customerEmail: newEmail || undefined,
      productName: newProduct,
      rating: newRating,
      comment: newComment,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check the review fields.");
      return;
    }
    const today = new Date();
    const isoDate = today.toISOString().slice(0, 10);
    const formatted = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(today);

    const created: Review = {
      id: `rev-${Date.now()}`,
      customerName: parsed.data.customerName,
      customerEmail: parsed.data.customerEmail || "customer@smartmushroom.co.ke",
      productName: parsed.data.productName,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      status: "approved",
      submittedAt: isoDate,
      submittedLabel: formatted,
    };

    setReviews((prev) => [created, ...prev]);
    setNewName("");
    setNewEmail("");
    setNewProduct("");
    setNewRating("5");
    setNewComment("");
    setAddOpen(false);
    toast.success(`Added review from ${created.customerName}.`);
  }

  return (
    <>
      <PageHeader
        title="Site Reviews"
        description="Manage and moderate customer feedback."
        actions={
          <Button type="button" variant="primary" size="md" onClick={() => setAddOpen(true)}>
            <Plus size={15} />
            Add Review
          </Button>
        }
      />

      <FilterCard
        title="Filters"
        subtitle="Refine results"
        sortAsc={sortAsc}
        onToggleSort={() => setSortAsc((v) => !v)}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-3 text-outline"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, email, or review text..."
                className="pl-9"
              />
            </div>

            <div className="relative">
              <Calendar
                size={15}
                className="pointer-events-none absolute left-3 top-3 text-outline"
              />
              <Input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by submitted date"
                className="pl-9"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              value={approvalFilter}
              onChange={(e) =>
                setApprovalFilter(e.target.value as "all" | "approved" | "pending")
              }
            >
              <option value="all">All approval states</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
            </Select>

            <Select
              value={ratingFilter}
              onChange={(e) =>
                setRatingFilter(
                  e.target.value as "all" | "5" | "4" | "3" | "2" | "1",
                )
              }
            >
              <option value="all">All ratings</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </Select>
          </div>

          <p className="text-xs text-outline">
            Approved reviews are visible to customers. Pending reviews are hidden.
          </p>
        </div>
      </FilterCard>

      {filtered.length === 0 ? (
        <DataTableContainer className="border border-outline-variant/60">
          <EmptyState
            title="No reviews match your filters"
            description="Try adjusting your search, rating, or approval state filter."
            icon={Star}
          />
        </DataTableContainer>
      ) : viewMode === "list" ? (
        <DataTableContainer className="border border-outline-variant/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-outline-variant/50 bg-surface-container-low/70 text-[11px] font-semibold uppercase tracking-wider text-outline">
              <tr>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Product</th>
                <th className="px-5 py-3.5">Rating</th>
                <th className="px-5 py-3.5">Comment</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Submitted</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40 bg-surface-container-lowest">
              {filtered.map((rev) => {
                const menuOpen = openMenuId === rev.id;

                return (
                  <tr
                    key={rev.id}
                    onClick={() => setViewingReview(rev)}
                    className="group cursor-pointer transition-colors hover:bg-surface-container-low/60"
                  >
                    <td className="whitespace-nowrap px-5 py-4">
                      <p className="font-semibold text-on-surface group-hover:text-primary">
                        {rev.customerName}
                      </p>
                      <p className="text-xs text-outline">{rev.customerEmail}</p>
                    </td>

                    <td className="px-5 py-4 text-on-surface-variant">
                      <span className="line-clamp-1 font-medium text-on-surface">
                        {rev.productName}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <div className="flex items-center gap-0.5 text-primary">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            size={14}
                            fill={i < rev.rating ? "currentColor" : "none"}
                            className={
                              i < rev.rating ? "text-primary" : "text-outline/30"
                            }
                          />
                        ))}
                      </div>
                    </td>

                    <td className="max-w-xs px-5 py-4 text-xs leading-relaxed text-on-surface-variant">
                      <p className="line-clamp-2">{rev.comment}</p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <Pill tone={rev.status === "approved" ? "forest" : "warning"}>
                        {rev.status === "approved" ? "Approved" : "Pending"}
                      </Pill>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-xs text-on-surface-variant">
                      {rev.submittedLabel}
                    </td>

                    <td
                      className="whitespace-nowrap px-5 py-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="relative inline-flex items-center gap-1.5">
                        <Tooltip content="View review">
                          <button
                            type="button"
                            aria-label={`View review by ${rev.customerName}`}
                            onClick={() => setViewingReview(rev)}
                            className="grid size-8 cursor-pointer place-items-center rounded-full border border-outline-variant/70 bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-primary-fixed/40 hover:text-primary"
                          >
                            <Eye size={14} />
                          </button>
                        </Tooltip>

                        <Tooltip
                          content={
                            rev.status === "approved"
                              ? "Move to pending"
                              : "Approve review"
                          }
                        >
                          <button
                            type="button"
                            aria-label={
                              rev.status === "approved"
                                ? "Unpublish review"
                                : "Approve review"
                            }
                            onClick={() => toggleStatus(rev.id)}
                            className="grid size-8 cursor-pointer place-items-center rounded-full border border-outline-variant/70 bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-surface-container-low hover:text-primary"
                          >
                            {rev.status === "approved" ? (
                              <XCircle size={14} />
                            ) : (
                              <CheckCircle2 size={14} className="text-primary" />
                            )}
                          </button>
                        </Tooltip>

                        <div
                          className="relative"
                          ref={menuOpen ? menuRef : undefined}
                        >
                          <Tooltip content="More actions">
                            <button
                              type="button"
                              aria-label="More actions"
                              onClick={() => setOpenMenuId(menuOpen ? null : rev.id)}
                              className="grid size-8 cursor-pointer place-items-center rounded-full border border-outline-variant/70 bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-surface-container-low hover:text-on-surface"
                            >
                              <MoreVertical size={14} />
                            </button>
                          </Tooltip>

                          {menuOpen ? (
                            <div className="absolute right-0 top-10 z-30 w-44 overflow-hidden rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-1.5 text-left shadow-[0_12px_32px_rgba(5,45,22,0.14)]">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setViewingReview(rev);
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                              >
                                <Eye size={13} className="text-primary" />
                                View details
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleStatus(rev.id)}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                              >
                                {rev.status === "approved" ? (
                                  <>
                                    <XCircle size={13} />
                                    Move to pending
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 size={13} className="text-primary" />
                                    Approve &amp; publish
                                  </>
                                )}
                              </button>
                              <div className="my-1 border-t border-outline-variant/40" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDeleteCandidate(rev);
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-secondary hover:bg-secondary/10"
                              >
                                <Trash2 size={13} />
                                Delete review
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableContainer>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((rev) => (
            <div
              key={rev.id}
              onClick={() => setViewingReview(rev)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setViewingReview(rev);
                }
              }}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-[0_2px_10px_rgba(5,45,22,0.03)] transition-all hover:border-primary/40"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-primary">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        size={14}
                        fill={i < rev.rating ? "currentColor" : "none"}
                        className={i < rev.rating ? "text-primary" : "text-outline/30"}
                      />
                    ))}
                  </div>
                  <Pill tone={rev.status === "approved" ? "forest" : "warning"}>
                    {rev.status === "approved" ? "Approved" : "Pending"}
                  </Pill>
                </div>
                <div>
                  <p className="font-semibold text-sm text-on-surface group-hover:text-primary">
                    {rev.customerName}
                  </p>
                  <p className="text-xs text-outline">
                    {rev.customerEmail} · {rev.submittedLabel}
                  </p>
                </div>
                <p className="text-xs font-semibold text-primary">{rev.productName}</p>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  {rev.comment}
                </p>
              </div>

              <div
                className="mt-4 flex items-center justify-between border-t border-outline-variant/40 pt-3"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => toggleStatus(rev.id)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    rev.status === "approved"
                      ? "bg-surface-container-low text-on-surface hover:bg-surface-container"
                      : "bg-primary text-on-primary hover:bg-primary/90"
                  }`}
                >
                  {rev.status === "approved" ? "Move to pending" : "Approve & Publish"}
                </button>
                <button
                  type="button"
                  aria-label="Delete review"
                  onClick={() => setDeleteCandidate(rev)}
                  className="cursor-pointer rounded-full p-2 text-outline transition-colors hover:bg-secondary/10 hover:text-secondary"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* View Review Modal */}
      <Modal
        open={Boolean(viewingReview)}
        onClose={() => setViewingReview(null)}
        title="Review Details"
        width="max-w-lg"
      >
        {viewingReview ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-outline-variant/50 pb-3">
              <div>
                <p className="font-semibold text-sm text-on-surface">
                  {viewingReview.customerName}
                </p>
                <p className="text-xs text-outline">{viewingReview.customerEmail}</p>
                <p className="mt-1 text-xs font-semibold text-primary">
                  {viewingReview.productName}
                </p>
              </div>
              <div className="text-right">
                <Pill tone={viewingReview.status === "approved" ? "forest" : "warning"}>
                  {viewingReview.status === "approved" ? "Approved" : "Pending"}
                </Pill>
                <p className="mt-1 text-[11px] text-outline">
                  {viewingReview.submittedLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-primary">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  size={16}
                  fill={i < viewingReview.rating ? "currentColor" : "none"}
                  className={i < viewingReview.rating ? "text-primary" : "text-outline/30"}
                />
              ))}
              <span className="ml-2 text-xs font-semibold text-on-surface-variant">
                {viewingReview.rating} / 5
              </span>
            </div>

            <div className="rounded-xl bg-surface-container-low p-4 text-sm leading-relaxed text-on-surface">
              {viewingReview.comment}
            </div>

            <div className="flex justify-between gap-2 border-t border-outline-variant/50 pt-4">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setDeleteCandidate(viewingReview)}
              >
                <Trash2 size={14} />
                Delete
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => toggleStatus(viewingReview.id)}
              >
                {viewingReview.status === "approved"
                  ? "Move to Pending"
                  : "Approve & Publish"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Add Review Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Customer Review"
        width="max-w-lg"
      >
        <form onSubmit={handleAddReview} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="rev-name">Customer Name</Label>
              <Input
                id="rev-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Wanjiku Njoroge"
                required
              />
            </div>
            <div>
              <Label htmlFor="rev-email">Customer Email</Label>
              <Input
                id="rev-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="wanjiku@example.com"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="rev-product">Product</Label>
              <Input
                id="rev-product"
                value={newProduct}
                onChange={(e) => setNewProduct(e.target.value)}
                placeholder="e.g. Button Grain Spawn"
                required
              />
            </div>
            <div>
              <Label htmlFor="rev-rating">Rating</Label>
              <Select
                id="rev-rating"
                value={newRating}
                onChange={(e) => setNewRating(e.target.value)}
              >
                <option value="5">5 Stars</option>
                <option value="4">4 Stars</option>
                <option value="3">3 Stars</option>
                <option value="2">2 Stars</option>
                <option value="1">1 Star</option>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="rev-comment">Review Comment</Label>
            <textarea
              id="rev-comment"
              rows={4}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write the customer feedback..."
              required
              className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-outline-variant/50 pt-4">
            <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              <Plus size={14} />
              Save Review
            </Button>
          </div>
        </form>
      </Modal>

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
