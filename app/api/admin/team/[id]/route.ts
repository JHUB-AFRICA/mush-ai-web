import { fail, handleError, ok } from "@/lib/api";
import { requireOwnerAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";

/**
 * DELETE /api/admin/team/[id] — Primary admin removes an invited admin,
 * immediately revoking their console access.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const auth = await requireOwnerAdmin();
    if (auth.error) return auth.error;

    const { id } = await params;
    const removed = await mutateStore((store) => {
      const before = store.invitedAdmins?.length ?? 0;
      store.invitedAdmins = (store.invitedAdmins ?? []).filter(
        (entry) => entry.id !== id,
      );
      return store.invitedAdmins.length < before;
    });

    if (!removed) return fail("Invited admin not found", 404);
    return ok({ removed: true });
  } catch (error) {
    return handleError(error);
  }
}
