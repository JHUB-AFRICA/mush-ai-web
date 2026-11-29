import { asString, fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";
import type { OrderStatus } from "@/lib/admin/types";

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

    const order = await mutateStore((store) => {
      const target = store.orders.find((entry) => entry.id === id);
      if (!target) return null;
      target.status = status;
      target.updatedAt = new Date().toISOString();
      return target;
    });

    if (!order) return fail("Order not found", 404);
    return ok({ order });
  } catch (error) {
    return handleError(error);
  }
}
