import NewsletterView from "@/components/admin/NewsletterView";
import {
  paginateItems,
  parsePaginationParams,
  type SearchParamsRecord,
} from "@/lib/admin/pagination";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminNewsletterPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const sp = await searchParams;
  const { page, pageSize } = parsePaginationParams(sp, 10);
  const data = await getAdminView();

  const sorted = [...data.subscribers].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const { items, pagination } = paginateItems(sorted, page, pageSize);

  return (
    <NewsletterView
      data={{ ...data, subscribers: items }}
      serverPagination={pagination}
    />
  );
}
