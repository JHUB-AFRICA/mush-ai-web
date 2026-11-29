import MessagesView from "@/components/admin/MessagesView";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminMessagesPage() {
  const data = await getAdminView();
  return <MessagesView data={data} />;
}
