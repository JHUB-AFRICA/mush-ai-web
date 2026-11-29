import ProductsView from "@/components/admin/ProductsView";
import { getAdminView } from "@/lib/admin/store";

export default async function AdminProductsPage() {
  const data = await getAdminView();
  return <ProductsView data={data} />;
}
