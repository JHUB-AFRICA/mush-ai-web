import { asString, fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { getAdminSession } from "@/lib/admin/auth";
import { mutateStore } from "@/lib/admin/store";
import type { MessageStatus } from "@/lib/admin/types";

const STATUSES: MessageStatus[] = ["unread", "read", "archived"];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;
    const body = await readJson(request);
    const status = asString(body.status) as MessageStatus | null;
    const replyBody = asString(body.replyBody);

    if (status && !STATUSES.includes(status)) return fail("Invalid message status");
    if (!status && !replyBody) return fail("Status or reply body is required");

    const session = await getAdminSession();
    const message = await mutateStore((store) => {
      const target = store.messages.find((entry) => entry.id === id);
      if (!target) return null;
      if (status) target.status = status;
      if (replyBody) {
        if (!target.replies) target.replies = [];
        target.replies.push({
          id: `rep-${Date.now()}`,
          sender: session?.email ?? store.admin.email,
          body: replyBody,
          sentAt: new Date().toISOString(),
        });
        target.status = "read";
      }
      return target;
    });

    if (!message) return fail("Message not found", 404);
    return ok({ message });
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
      const before = store.messages.length;
      store.messages = store.messages.filter((entry) => entry.id !== id);
      return store.messages.length < before;
    });

    if (!removed) return fail("Message not found", 404);
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
