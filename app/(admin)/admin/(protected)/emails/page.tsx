import EmailLogsView from "@/components/admin/EmailLogsView";
import {
  paginateItems,
  parsePaginationParams,
  type SearchParamsRecord,
} from "@/lib/admin/pagination";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminEmailsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const sp = await searchParams;
  const { page, pageSize } = parsePaginationParams(sp, 10);
  const data = await getAdminView();

  const { items, pagination } = paginateItems(data.outgoingLogs, page, pageSize);

  return (
    <EmailLogsView
      data={{ ...data, outgoingLogs: items }}
      serverPagination={pagination}
    />
  );
}
