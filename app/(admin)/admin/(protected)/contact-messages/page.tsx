import ContactMessagesView from "@/components/admin/ContactMessagesView";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminContactMessagesPage() {
  const data = await getAdminView();
  return <ContactMessagesView data={data} />;
}
