import { asString, fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";
import type { OrderStatus } from "@/lib/admin/types";
import { dispatchOrderConfirmation } from "@/lib/order-notifications";

const STATUSES: OrderStatus[] = ["pending", "paid", "failed", "cancelled"];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;
    const body = await readJson(request);
    const status = asString(body.status) as OrderStatus | null;
    if (!status || !STATUSES.includes(status)) {
      return fail("Invalid order status");
    }

    const now = new Date().toISOString();
    const order = await mutateStore((store) => {
      const target = store.orders.find((entry) => entry.id === id);
      if (!target) return null;
      target.status = status;
      target.updatedAt = now;
      if (status === "paid" && !target.paidAt) {
        target.paidAt = now;
      }
      return { ...target };
    });

    if (!order) return fail("Order not found", 404);

    if (status === "paid" && !order.confirmationSentAt) {
      const requestOrigin = new URL(request.url).origin;
      try {
        await dispatchOrderConfirmation(order, requestOrigin);
      } catch (notifyErr) {
        console.warn(
          "[admin/orders] Confirmation dispatch failed:",
          (notifyErr as Error)?.message,
        );
      }
    }

    return ok({ order });
  } catch (error) {
    return handleError(error);
  }
}
