import { formatKsh } from "@/lib/format";
import type { AdminNotification, AdminStore } from "./types";

export function buildAdminNotifications(store: AdminStore): AdminNotification[] {
  const unreadMessages = store.messages.filter((m) => m.status === "unread");

  return [
    ...store.orders
      .filter((order) => order.status === "pending")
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
    ...unreadMessages.map((message) => ({
      id: `msg-${message.id}`,
      targetId: message.id,
      category: "message" as const,
      title: `Message from ${message.name}`,
      description: message.subject,
      href: "/admin/contact-messages",
      timestamp: message.createdAt,
    })),
    ...store.products
      .filter((product) => product.stock <= store.settings.lowStockThreshold)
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
  ].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}
