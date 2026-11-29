import OrdersView from "@/components/admin/OrdersView";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminOrdersPage() {
  const data = await getAdminView();
  return <OrdersView data={data} />;
}
