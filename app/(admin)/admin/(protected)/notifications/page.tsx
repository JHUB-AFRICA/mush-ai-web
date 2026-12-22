import NotificationsView from "@/components/admin/NotificationsView";
import { buildAdminNotifications } from "@/lib/admin/notifications";
import {
  paginateItems,
  parsePaginationParams,
  type SearchParamsRecord,
} from "@/lib/admin/pagination";
import { readStore } from "@/lib/admin/store";

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const sp = await searchParams;
  const { page, pageSize } = parsePaginationParams(sp, 10);
  const store = await readStore();
  const allNotifications = buildAdminNotifications(store);
  const { items, pagination } = paginateItems(allNotifications, page, pageSize);

  return (
    <NotificationsView
      notifications={items}
      serverPagination={pagination}
    />
  );
}
