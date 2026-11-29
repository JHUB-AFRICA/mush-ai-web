import NewsletterView from "@/components/admin/NewsletterView";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminNewsletterPage() {
  const data = await getAdminView();
  return <NewsletterView data={data} />;
}
