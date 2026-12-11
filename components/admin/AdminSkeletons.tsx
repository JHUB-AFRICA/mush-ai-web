/**
 * Reusable SmartMushroom-styled skeleton loading placeholders for admin routes.
 * Mirrors the exact spatial rhythm of the Dashboard and admin list/table pages.
 */

function Shimmer({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-surface-container/80 ${className}`}
    />
  );
}

export function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading admin dashboard"
      className="space-y-6"
    >
      {/* 1. Welcome Card Skeleton */}
      <section className="overflow-hidden rounded-2xl bg-surface-container-lowest p-6 shadow-[0_4px_24px_rgba(5,45,22,0.05)] sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-3">
            <Shimmer className="h-3.5 w-20 rounded-md" />
            <Shimmer className="h-10 w-72 max-w-full rounded-xl sm:h-12 sm:w-96" />
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Shimmer className="h-11 w-36 rounded-xl" />
              <Shimmer className="h-11 w-36 rounded-xl bg-surface-container-low" />
            </div>
          </div>
          <Shimmer className="mx-auto h-36 w-52 shrink-0 rounded-2xl bg-surface-container-low sm:mx-0 sm:h-40 sm:w-56 lg:h-44 lg:w-64" />
        </div>
      </section>

      {/* 2. Needs Attention Scroll Area Skeleton */}
      <section className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.05)]">
        <div className="flex items-center justify-between border-b border-outline-variant/50 px-5 py-4">
          <div className="space-y-2">
            <Shimmer className="h-5 w-36 rounded-md" />
            <Shimmer className="h-3.5 w-64 max-w-full rounded-md bg-surface-container-low" />
          </div>
          <Shimmer className="h-4 w-24 rounded-md" />
        </div>
        <div className="divide-y divide-outline-variant/35">
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-4 px-6 py-4"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <Shimmer className="size-12 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Shimmer className="h-4 w-56 max-w-full rounded-md" />
                  <Shimmer className="h-3 w-40 max-w-full rounded-md bg-surface-container-low" />
                </div>
              </div>
              <Shimmer className="h-4 w-16 shrink-0 rounded-md" />
            </div>
          ))}
        </div>
      </section>

      {/* 3. Summaries Card Skeleton */}
      <section className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.05)]">
        <div className="flex flex-col gap-4 border-b border-outline-variant/50 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <Shimmer className="h-5 w-28 rounded-md" />
            <Shimmer className="h-3.5 w-72 max-w-full rounded-md bg-surface-container-low" />
          </div>
          <Shimmer className="h-10 w-80 max-w-full rounded-xl bg-surface-container-low" />
        </div>
        <div className="p-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((card) => (
              <div
                key={card}
                className="space-y-3 rounded-2xl bg-surface-container-low/75 p-5"
              >
                <Shimmer className="h-3 w-24 rounded-md" />
                <Shimmer className="h-8 w-28 rounded-lg" />
                <Shimmer className="h-3 w-32 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Recent Orders & Top Products Skeleton */}
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.05)]">
          <div className="flex items-center justify-between border-b border-outline-variant/50 px-5 py-4">
            <div className="space-y-2">
              <Shimmer className="h-5 w-32 rounded-md" />
              <Shimmer className="h-3.5 w-52 rounded-md bg-surface-container-low" />
            </div>
            <Shimmer className="h-4 w-16 rounded-md" />
          </div>
          <div className="divide-y divide-outline-variant/35">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="flex items-center justify-between gap-4 px-6 py-4"
              >
                <Shimmer className="h-4 w-20 rounded-md" />
                <div className="flex-1 space-y-1.5">
                  <Shimmer className="h-4 w-32 rounded-md" />
                  <Shimmer className="h-3 w-20 rounded-md bg-surface-container-low" />
                </div>
                <Shimmer className="h-4 w-16 rounded-md" />
                <Shimmer className="h-4 w-16 rounded-md" />
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.05)]">
          <div className="flex items-center justify-between border-b border-outline-variant/50 px-5 py-4">
            <div className="space-y-2">
              <Shimmer className="h-5 w-40 rounded-md" />
              <Shimmer className="h-3.5 w-36 rounded-md bg-surface-container-low" />
            </div>
            <Shimmer className="h-4 w-16 rounded-md" />
          </div>
          <div className="divide-y divide-outline-variant/35">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center gap-3.5 px-6 py-3.5">
                <Shimmer className="size-11 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Shimmer className="h-4 w-36 rounded-md" />
                  <Shimmer className="h-3 w-20 rounded-md bg-surface-container-low" />
                </div>
                <Shimmer className="h-3.5 w-14 rounded-md" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function TablePageSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading page content"
      className="space-y-6"
    >
      {/* Page Header Skeleton */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2.5">
          <Shimmer className="h-9 w-44 rounded-xl sm:h-11 sm:w-56" />
          <Shimmer className="h-4 w-80 max-w-full rounded-md bg-surface-container-low" />
        </div>
        <Shimmer className="h-10 w-40 rounded-xl" />
      </div>

      {/* Filter Card Skeleton */}
      <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-[0_4px_24px_rgba(5,45,22,0.05)] sm:p-6">
        <div className="flex items-center justify-between pb-4">
          <div className="space-y-2">
            <Shimmer className="h-5 w-28 rounded-md" />
            <Shimmer className="h-3.5 w-40 rounded-md bg-surface-container-low" />
          </div>
          <Shimmer className="h-9 w-20 rounded-xl bg-surface-container-low" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Shimmer className="h-10 rounded-xl bg-surface-container-low" />
          <Shimmer className="h-10 rounded-xl bg-surface-container-low" />
          <Shimmer className="h-10 rounded-xl bg-surface-container-low" />
        </div>
      </section>

      {/* Data Table Skeleton */}
      <section className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.05)]">
        <div className="bg-surface-container-low px-6 py-4">
          <Shimmer className="h-3.5 w-full max-w-2xl rounded-md" />
        </div>
        <div className="divide-y divide-outline-variant/35">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-4 px-6 py-4"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Shimmer className="size-10 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Shimmer className="h-4 w-44 max-w-full rounded-md" />
                  <Shimmer className="h-3 w-28 rounded-md bg-surface-container-low" />
                </div>
              </div>
              <Shimmer className="hidden h-4 w-24 rounded-md sm:block" />
              <Shimmer className="h-4 w-16 rounded-md" />
              <Shimmer className="h-4 w-16 rounded-md" />
              <Shimmer className="size-8 rounded-lg bg-surface-container-low" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
