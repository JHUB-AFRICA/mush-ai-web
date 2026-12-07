import type { Metadata } from "next";
import ShopView from "@/components/shop/navigation/ShopView";
import BackToTop from "@/components/ui/BackToTop";
import { getStorefrontProducts } from "@/lib/admin/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop & Services | SmartMushroom Kenya",
  description:
    "Order fresh button mushrooms, certified grain spawn, modular pumice grow units, IoT telemetry hubs, and book agronomy training for pickup in Juja and Westlands.",
};

export default async function ShopPage() {
  const products = await getStorefrontProducts();
  return (
    <>
      <ShopView products={products} />
      <BackToTop />
    </>
  );
}
