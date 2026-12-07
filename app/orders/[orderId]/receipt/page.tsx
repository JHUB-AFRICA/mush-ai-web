import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readStore } from "@/lib/admin/store";
import ReceiptView from "@/components/shop/receipt/ReceiptView";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ orderId: string }>;
}): Promise<Metadata> {
  const { orderId } = await params;
  const store = await readStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) {
    return { title: "Receipt Not Found | SmartMushroom" };
  }
  return {
    title: `Receipt ${order.reference} | SmartMushroom Kenya`,
    description: `Official SmartMushroom payment receipt for order ${order.reference}.`,
  };
}

export default async function OrderReceiptPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const store = await readStore();
  const order = store.orders.find((o) => o.id === orderId);

  if (!order) {
    notFound();
  }

  return (
    <main className="min-h-screen w-full bg-background">
      <ReceiptView order={order} />
    </main>
  );
}
