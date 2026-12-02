import { redirect } from "next/navigation";
import SettingsView from "@/components/admin/SettingsView";
import { getAdminSession } from "@/lib/admin/auth";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminSettingsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const data = await getAdminView();
  return <SettingsView data={data} currentAdmin={session} />;
}
