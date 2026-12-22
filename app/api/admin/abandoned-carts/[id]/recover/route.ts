import { fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { readStore } from "@/lib/admin/store";
import { sendAbandonedCartRecovery } from "@/lib/outgoing-messages";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;
    const body = await readJson(request);
    const rawChannels = Array.isArray(body.channels) ? body.channels : ["email"];
    const channels = rawChannels.filter(
      (c): c is "email" | "whatsapp" => c === "email" || c === "whatsapp",
    );

    if (channels.length === 0) {
      return fail("Select at least one channel (email or whatsapp).");
    }

    const store = await readStore();
    const order = store.orders.find((o) => o.id === id);
    if (!order) return fail("Abandoned cart order not found", 404);

    if (channels.includes("email") && !order.email) {
      return fail("This customer does not have an email address on record.");
    }
    if (channels.includes("whatsapp") && !order.phone) {
      return fail("This customer does not have a phone number on record.");
    }

    const requestOrigin = new URL(request.url).origin;
    const result = await sendAbandonedCartRecovery({
      order,
      channels,
      requestOrigin,
    });

    return ok({ result });
  } catch (error) {
    return handleError(error);
  }
}
