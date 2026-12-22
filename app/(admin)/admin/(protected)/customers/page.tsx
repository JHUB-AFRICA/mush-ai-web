import CustomersView from "@/components/admin/CustomersView";
import {
  paginateItems,
  parsePaginationParams,
  type SearchParamsRecord,
} from "@/lib/admin/pagination";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const sp = await searchParams;
  const { page, pageSize } = parsePaginationParams(sp, 10);
  const data = await getAdminView();

  const sorted = [...data.customers].sort((a, b) => b.totalSpent - a.totalSpent);
  const { items, pagination } = paginateItems(sorted, page, pageSize);

  return (
    <CustomersView
      data={{ ...data, customers: items }}
      serverPagination={pagination}
    />
  );
}
