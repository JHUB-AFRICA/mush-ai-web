import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { CartProvider } from "@/components/shop/cart/CartProvider";
import { getStorefrontProducts } from "@/lib/admin/store";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const products = await getStorefrontProducts();

  return (
    <CartProvider products={products}>
      <Header />
      <main className="w-full pt-20 bg-background">{children}</main>
      <Footer />
    </CartProvider>
  );
}
