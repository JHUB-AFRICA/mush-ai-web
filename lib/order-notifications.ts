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

function isLocalhostUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/|$)/i.test(
    url.trim(),
  );
}

export function resolvePublicAppUrl(requestOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (requestOrigin) return requestOrigin.replace(/\/$/, "");
  return "https://smartmushroom.co.ke";
}

/**
 * Africa's Talking's gateway WAF rejects SMS bodies containing `localhost` or `127.0.0.1`
 * with HTTP 403 Forbidden. Always use a public HTTPS domain inside SMS links.
 */
function resolveSmsPublicBaseUrl(requestOrigin?: string): string {
  const dedicated = process.env.SMS_PUBLIC_URL?.trim();
  if (dedicated && !isLocalhostUrl(dedicated)) {
    return dedicated.replace(/\/$/, "");
  }
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && !isLocalhostUrl(configured)) {
    return configured.replace(/\/$/, "");
  }
  if (requestOrigin && !isLocalhostUrl(requestOrigin)) {
    return requestOrigin.replace(/\/$/, "");
  }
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
  const appBaseUrl = resolvePublicAppUrl(requestOrigin);
  const smsBaseUrl = resolveSmsPublicBaseUrl(requestOrigin);

  const receiptUrl = `${appBaseUrl}/orders/${order.id}/receipt`;
  const downloadUrl = `${appBaseUrl}/api/orders/${order.id}/receipt?download=1`;
  const smsReceiptUrl = `${smsBaseUrl}/orders/${order.id}/receipt`;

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
    `Download receipt: ${smsReceiptUrl}`;

  const [sms, email] = await Promise.all([
    sendAfricasTalkingSms({ to: order.phone, message: smsMessage }),
    sendOrderReceiptEmail(order, { receiptUrl, downloadUrl }),
  ]);

  if (!sms.sent && !sms.skipped) {
    console.error(
      `[Africa's Talking] SMS failed for order ${order.reference}:`,
      sms.error || sms.status,
    );
  } else if (sms.sent) {
    console.info(
      `[Africa's Talking] SMS delivered for order ${order.reference} (${sms.messageId ?? "ok"})`,
    );
  }

  if (!email.sent && !email.skipped) {
    console.error(
      `[Receipt Email] Email failed for order ${order.reference}:`,
      email.error,
    );
  }

  // Stamp confirmationSentAt once at least one channel succeeded (or both are intentionally skipped)
  if (sms.sent || email.sent || (sms.skipped && email.skipped)) {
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
  }

  return { sms, email, receiptUrl, downloadUrl };
}
