import SettingsView from "@/components/admin/SettingsView";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminSettingsPage() {
  const data = await getAdminView();
  return <SettingsView data={data} />;
}
