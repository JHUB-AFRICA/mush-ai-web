import { fail, handleError, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";

/**
 * DELETE /api/admin/newsletter/drafts/[id] — Delete a saved newsletter draft.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;

    const removed = await mutateStore((store) => {
      const list = store.newsletters ?? [];
      const target = list.find((entry) => entry.id === id);
      if (!target) return false;
      store.newsletters = list.filter((entry) => entry.id !== id);
      return true;
    });

    if (!removed) return fail("Newsletter not found.", 404);
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
