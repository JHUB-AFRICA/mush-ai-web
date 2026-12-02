import { fail, handleError } from "@/lib/api";
import { readStore } from "@/lib/admin/store";
import { generateReceiptPdf } from "@/lib/receipt-pdf";

/**
 * GET /api/orders/[id]/receipt
 *
 * Generates and streams a real PDF payment receipt matching the on-screen design.
 * Pass `?download=1` to force an immediate `.pdf` file download.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const { id } = await params;
    const url = new URL(request.url);
    const shouldDownload = url.searchParams.get("download") !== "0";

    const store = await readStore();
    const order = store.orders.find((o) => o.id === id);

    if (!order) {
      return fail("Receipt not found for this order.", 404);
    }

    const pdfBytes = await generateReceiptPdf(order);
    const safeRef = order.reference.replace(/[^a-zA-Z0-9-_]/g, "");
    const filename = `SmartMushroom-Receipt-${safeRef || order.id}.pdf`;

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${shouldDownload ? "attachment" : "inline"}; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
