import ProductsView from "@/components/admin/ProductsView";
import {
  paginateItems,
  parsePaginationParams,
  type SearchParamsRecord,
} from "@/lib/admin/pagination";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const sp = await searchParams;
  const { page, pageSize } = parsePaginationParams(sp, 10);
  const data = await getAdminView();

  const { items, pagination } = paginateItems(data.products, page, pageSize);

  return (
    <ProductsView
      data={{ ...data, products: items }}
      serverPagination={pagination}
    />
  );
}
