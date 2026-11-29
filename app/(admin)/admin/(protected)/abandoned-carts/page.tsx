import AbandonedCartsView from "@/components/admin/AbandonedCartsView";
import { getAdminView } from "@/lib/admin/store";

export default async function AbandonedCartsPage() {
  const data = await getAdminView();
  return <AbandonedCartsView data={data} />;
}
