import { fail, handleError } from "@/lib/api";
import { readStore } from "@/lib/admin/store";
import { buildReceiptHtml } from "@/lib/receipt";
import { resolvePublicAppUrl } from "@/lib/order-notifications";

/**
 * GET /api/orders/[id]/receipt
 *
 * Serves a standalone, printable HTML receipt for the given order.
 * Pass `?download=1` to force a direct file download.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const { id } = await params;
    const url = new URL(request.url);
    const shouldDownload = url.searchParams.get("download") === "1";

    const store = await readStore();
    const order = store.orders.find((o) => o.id === id);

    if (!order) {
      return fail("Receipt not found for this order.", 404);
    }

    const baseUrl = resolvePublicAppUrl(url.origin);
    const receiptUrl = `${baseUrl}/orders/${order.id}/receipt`;
    const downloadUrl = `${baseUrl}/api/orders/${order.id}/receipt?download=1`;

    const html = buildReceiptHtml(order, { receiptUrl, downloadUrl });
    const safeRef = order.reference.replace(/[^a-zA-Z0-9-_]/g, "");

    const headers: Record<string, string> = {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    };

    if (shouldDownload) {
      headers["Content-Disposition"] =
        `attachment; filename="SmartMushroom-Receipt-${safeRef || order.id}.html"`;
    }

    return new Response(html, { status: 200, headers });
  } catch (error) {
    return handleError(error);
  }
}
