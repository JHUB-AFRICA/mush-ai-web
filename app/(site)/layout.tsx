import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { CartProvider } from "@/components/shop/cart/CartProvider";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <Header />
      <main className="w-full pt-20 bg-background">{children}</main>
      <Footer />
    </CartProvider>
  );
}
