import { asString, fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;
    const body = await readJson(request);
    const status = asString(body.status);
    if (status !== "active" && status !== "unsubscribed") {
      return fail("Invalid subscriber status");
    }

    const subscriber = await mutateStore((store) => {
      const target = store.subscribers.find((entry) => entry.id === id);
      if (!target) return null;
      target.status = status;
      return target;
    });

    if (!subscriber) return fail("Subscriber not found", 404);
    return ok({ subscriber });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;
    const removed = await mutateStore((store) => {
      const before = store.subscribers.length;
      store.subscribers = store.subscribers.filter((entry) => entry.id !== id);
      return store.subscribers.length < before;
    });

    if (!removed) return fail("Subscriber not found", 404);
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
