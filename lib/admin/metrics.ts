import type { AdminView } from "./types";

export type SalesPoint = { label: string; revenue: number; orders: number };

export function getDashboardMetrics(store: AdminView) {
  const paidOrders = store.orders.filter((order) => order.status === "paid");
  const revenue = paidOrders.reduce((sum, order) => sum + order.total, 0);
  const pending = store.orders.filter((order) => order.status === "pending").length;
  const lowStock = store.products.filter(
    (product) => product.stock <= store.settings.lowStockThreshold,
  );
  const activeProducts = store.products.filter(
    (product) => product.status === "active",
  ).length;
  const unreadMessages = store.messages.filter(
    (message) => message.status === "unread",
  ).length;
  const averageOrder =
    paidOrders.length > 0 ? Math.round(revenue / paidOrders.length) : 0;

  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const sales: SalesPoint[] = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() - (6 - index));
    const next = new Date(date);
    next.setUTCDate(next.getUTCDate() + 1);

    const orders = paidOrders.filter((order) => {
      const created = new Date(order.createdAt);
      return created >= date && created < next;
    });

    return {
      label: days[date.getUTCDay()],
      revenue: orders.reduce((sum, order) => sum + order.total, 0),
      orders: orders.length,
    };
  });

  const topProducts = [...store.products]
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 5);

  return {
    revenue,
    paidOrders: paidOrders.length,
    pending,
    lowStock,
    activeProducts,
    unreadMessages,
    averageOrder,
    sales,
    topProducts,
  };
}
