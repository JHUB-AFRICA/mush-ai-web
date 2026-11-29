import CustomersView from "@/components/admin/CustomersView";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminCustomersPage() {
  const data = await getAdminView();
  return <CustomersView data={data} />;
}
