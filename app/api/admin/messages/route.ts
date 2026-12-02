import { fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";

export async function PATCH(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const body = await readJson(request);
    if (body.markAllRead !== true) {
      return fail("Expected markAllRead: true");
    }

    const updatedCount = await mutateStore((store) => {
      let count = 0;
      for (const message of store.messages) {
        if (message.status === "unread") {
          message.status = "read";
          count++;
        }
      }
      return count;
    });

    return ok({ updatedCount });
  } catch (error) {
    return handleError(error);
  }
}
