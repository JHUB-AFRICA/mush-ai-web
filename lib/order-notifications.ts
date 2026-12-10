import {
  buildOrderReceiptWhatsAppMessage,
  buildOrderReceiptWhatsAppUrl,
  sendWhatsAppReceipt,
  type WhatsAppDispatchResult,
} from "./whatsapp";
import { sendOrderReceiptEmail, type EmailDispatchResult } from "./receipt";
import { mutateStore } from "./admin/store";
import type { AdminOrder } from "./admin/types";

export interface OrderConfirmationResult {
  whatsapp: WhatsAppDispatchResult;
  email: EmailDispatchResult;
  receiptUrl: string;
  downloadUrl: string;
  whatsappUrl: string | null;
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

function resolveWhatsAppPublicBaseUrl(requestOrigin?: string): string {
  const dedicated = process.env.WHATSAPP_PUBLIC_URL?.trim();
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
 * Idempotently sends the order confirmation receipt via WhatsApp and email
 * to the customer once payment succeeds.
 */
export async function dispatchOrderConfirmation(
  order: AdminOrder,
  requestOrigin?: string,
): Promise<OrderConfirmationResult> {
  const appBaseUrl = resolvePublicAppUrl(requestOrigin);
  const whatsappBaseUrl = resolveWhatsAppPublicBaseUrl(requestOrigin);

  const receiptUrl = `${appBaseUrl}/orders/${order.id}/receipt`;
  const downloadUrl = `${appBaseUrl}/api/orders/${order.id}/receipt?download=1`;
  const whatsappReceiptUrl = `${whatsappBaseUrl}/orders/${order.id}/receipt`;

  const whatsappMessage = buildOrderReceiptWhatsAppMessage(
    order,
    whatsappReceiptUrl,
  );
  const whatsappUrl = buildOrderReceiptWhatsAppUrl(order.phone, whatsappMessage);

  // Prevent duplicate dispatches if both Daraja callback and status polling fire
  if (order.confirmationSentAt) {
    return {
      whatsapp: { sent: true, status: "Already dispatched", whatsappUrl: whatsappUrl ?? undefined },
      email: { sent: true },
      receiptUrl,
      downloadUrl,
      whatsappUrl,
    };
  }

  const [whatsapp, email] = await Promise.all([
    sendWhatsAppReceipt({ to: order.phone, message: whatsappMessage }),
    sendOrderReceiptEmail(order, { receiptUrl, downloadUrl }),
  ]);

  if (!whatsapp.sent && !whatsapp.skipped) {
    console.error(
      `[WhatsApp] Receipt dispatch failed for order ${order.reference}:`,
      whatsapp.error || whatsapp.status,
    );
  } else if (whatsapp.sent) {
    console.info(
      `[WhatsApp] Receipt delivered for order ${order.reference} (${whatsapp.messageId ?? "ok"})`,
    );
  }

  if (!email.sent && !email.skipped) {
    console.error(
      `[Receipt Email] Email failed for order ${order.reference}:`,
      email.error,
    );
  }

  // Stamp confirmationSentAt once at least one channel succeeded (or both are intentionally skipped)
  if (whatsapp.sent || email.sent || (whatsapp.skipped && email.skipped)) {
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

  return { whatsapp, email, receiptUrl, downloadUrl, whatsappUrl };
}
