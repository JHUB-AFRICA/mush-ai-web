import { formatKsh } from "@/lib/format";
import { sendAfricasTalkingSms, type SmsDispatchResult } from "./africastalking";
import { sendOrderReceiptEmail, type EmailDispatchResult } from "./receipt";
import { mutateStore } from "./admin/store";
import type { AdminOrder } from "./admin/types";

export interface OrderConfirmationResult {
  sms: SmsDispatchResult;
  email: EmailDispatchResult;
  receiptUrl: string;
  downloadUrl: string;
}

export function resolvePublicAppUrl(requestOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (requestOrigin) return requestOrigin.replace(/\/$/, "");
  return "https://smartmushroom.co.ke";
}

/**
 * Idempotently sends order confirmation SMS (Africa's Talking) and
 * receipt email to the customer once payment succeeds.
 */
export async function dispatchOrderConfirmation(
  order: AdminOrder,
  requestOrigin?: string,
): Promise<OrderConfirmationResult> {
  const baseUrl = resolvePublicAppUrl(requestOrigin);
  const receiptUrl = `${baseUrl}/orders/${order.id}/receipt`;
  const downloadUrl = `${baseUrl}/api/orders/${order.id}/receipt?download=1`;

  // Prevent duplicate dispatches if both Daraja callback and status polling fire
  if (order.confirmationSentAt) {
    return {
      sms: { sent: true, status: "Already dispatched" },
      email: { sent: true },
      receiptUrl,
      downloadUrl,
    };
  }

  const firstName = order.customerName.split(" ")[0] || "Customer";
  const txCode =
    order.mpesaReceiptNumber || order.paymentReference || "Confirmed";
  const itemSummary = order.items
    .map((i) => `${i.name} x${i.quantity}`)
    .join(", ");

  const smsMessage =
    `Hi ${firstName}, your SmartMushroom order ${order.reference} (${itemSummary}) is confirmed! ` +
    `Paid ${formatKsh(order.total)} (M-Pesa: ${txCode}). ` +
    `Download receipt: ${receiptUrl}`;

  const [sms, email] = await Promise.all([
    sendAfricasTalkingSms({ to: order.phone, message: smsMessage }),
    sendOrderReceiptEmail(order, { receiptUrl, downloadUrl }),
  ]);

  // Stamp confirmationSentAt so future polls don't re-send
  try {
    await mutateStore((store) => {
      const target = store.orders.find((o) => o.id === order.id);
      if (target && !target.confirmationSentAt) {
        target.confirmationSentAt = new Date().toISOString();
      }
    });
  } catch (err) {
    console.warn(
      "[notifications] Could not stamp confirmationSentAt:",
      (err as Error)?.message,
    );
  }

  return { sms, email, receiptUrl, downloadUrl };
}
