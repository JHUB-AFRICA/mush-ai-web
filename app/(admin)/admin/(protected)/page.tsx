import DashboardView from "@/components/admin/DashboardView";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminOverviewPage() {
  const data = await getAdminView();
  return <DashboardView data={data} />;
}
