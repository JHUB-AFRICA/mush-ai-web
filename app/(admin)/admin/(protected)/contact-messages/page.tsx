import ContactMessagesView from "@/components/admin/ContactMessagesView";
import {
  paginateItems,
  parsePaginationParams,
  type SearchParamsRecord,
} from "@/lib/admin/pagination";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminContactMessagesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const sp = await searchParams;
  const { page, pageSize } = parsePaginationParams(sp, 10);
  const data = await getAdminView();

  const sorted = [...data.messages].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const { items, pagination } = paginateItems(sorted, page, pageSize);

  return (
    <ContactMessagesView
      data={{ ...data, messages: items }}
      serverPagination={pagination}
    />
  );
}
