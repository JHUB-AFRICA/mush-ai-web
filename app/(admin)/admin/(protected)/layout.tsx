import { redirect } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { getAdminSession } from "@/lib/admin/auth";
import { readStore } from "@/lib/admin/store";
import type { AdminNotification } from "@/lib/admin/types";
import { formatKsh } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const store = await readStore();
  const unreadMessagesList = store.messages.filter(
    (message) => message.status === "unread",
  );

  const notifications: AdminNotification[] = [
    ...store.orders
      .filter((order) => order.status === "pending")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6)
      .map((order) => ({
        id: `order-${order.id}`,
        targetId: order.id,
        category: "order" as const,
        title: `Pending order ${order.reference}`,
        description: `${order.customerName} · ${formatKsh(order.total)} awaiting payment`,
        href: `/admin/orders?order=${encodeURIComponent(order.id)}`,
        timestamp: order.createdAt,
        meta: { reference: order.reference },
      })),
    ...unreadMessagesList
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6)
      .map((message) => ({
        id: `msg-${message.id}`,
        targetId: message.id,
        category: "message" as const,
        title: `Message from ${message.name}`,
        description: message.subject,
        href: `/admin/messages?message=${encodeURIComponent(message.id)}`,
        timestamp: message.createdAt,
      })),
    ...store.products
      .filter((product) => product.stock <= store.settings.lowStockThreshold)
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 6)
      .map((product) => ({
        id: `stock-${product.id}`,
        targetId: product.id,
        category: "stock" as const,
        title: product.stock === 0 ? "Out of stock" : "Low stock alert",
        description: `${product.name} · ${
          product.stock === 0 ? "0 units left" : `${product.stock} units left`
        }`,
        href: `/admin/products?product=${encodeURIComponent(product.id)}`,
        timestamp: product.updatedAt || product.createdAt,
        meta: { stock: product.stock },
      })),
    ...store.orders
      .filter((order) => order.status === "failed")
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 4)
      .map((order) => ({
        id: `cart-${order.id}`,
        targetId: order.id,
        category: "cart" as const,
        title: "Abandoned checkout",
        description: `${order.customerName} · ${formatKsh(order.total)} not completed`,
        href: "/admin/abandoned-carts",
        timestamp: order.updatedAt || order.createdAt,
        meta: { reference: order.reference },
      })),
  ]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 20);

  return (
    <AdminShell
      adminEmail={session.email}
      unreadMessages={unreadMessagesList.length}
      notifications={notifications}
    >
      {children}
    </AdminShell>
  );
}
