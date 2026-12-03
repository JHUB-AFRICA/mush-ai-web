import { asString, fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";

function parseIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .filter((entry): entry is string => typeof entry === "string")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  );
}

/**
 * PATCH /api/admin/subscribers — Bulk update status (active / unsubscribed) for selected subscribers.
 */
export async function PATCH(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const body = await readJson(request);
    const ids = parseIds(body.ids);
    const status = asString(body.status);

    if (ids.length === 0) {
      return fail("Please select at least one subscriber.");
    }
    if (status !== "active" && status !== "unsubscribed") {
      return fail("Invalid subscriber status.");
    }

    const idSet = new Set(ids);
    const updatedCount = await mutateStore((store) => {
      let count = 0;
      for (const subscriber of store.subscribers) {
        if (idSet.has(subscriber.id)) {
          subscriber.status = status;
          count += 1;
        }
      }
      return count;
    });

    if (updatedCount === 0) {
      return fail("No matching subscribers found.", 404);
    }

    return ok({ updatedCount, status });
  } catch (error) {
    return handleError(error);
  }
}

/**
 * DELETE /api/admin/subscribers — Bulk delete selected subscribers.
 */
export async function DELETE(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const body = await readJson(request);
    const ids = parseIds(body.ids);

    if (ids.length === 0) {
      return fail("Please select at least one subscriber to delete.");
    }

    const idSet = new Set(ids);
    const deletedCount = await mutateStore((store) => {
      const before = store.subscribers.length;
      store.subscribers = store.subscribers.filter(
        (entry) => !idSet.has(entry.id),
      );
      return before - store.subscribers.length;
    });

    if (deletedCount === 0) {
      return fail("No matching subscribers found.", 404);
    }

    return ok({ deletedCount });
  } catch (error) {
    return handleError(error);
  }
}
