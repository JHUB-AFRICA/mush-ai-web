import AbandonedCartsView from "@/components/admin/AbandonedCartsView";
import {
  paginateItems,
  parsePaginationParams,
  type SearchParamsRecord,
} from "@/lib/admin/pagination";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminAbandonedCartsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const sp = await searchParams;
  const { page, pageSize } = parsePaginationParams(sp, 10);
  const data = await getAdminView();

  const abandoned = data.orders
    .filter((o) => o.status === "pending" || o.status === "failed")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const { items, pagination } = paginateItems(abandoned, page, pageSize);

  return (
    <AbandonedCartsView
      data={{ ...data, orders: items }}
      serverPagination={pagination}
    />
  );
}
