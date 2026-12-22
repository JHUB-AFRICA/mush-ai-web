import EmailLogsView from "@/components/admin/EmailLogsView";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminEmailsPage() {
  const data = await getAdminView();
  return <EmailLogsView data={data} />;
}
