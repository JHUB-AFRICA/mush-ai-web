import { formatKsh } from "./format";
import { generateReceiptPdf } from "./receipt-pdf";
import { formatEastAfricaDateTime, type EmailDispatchResult } from "./receipt";
import { buildOrderReceiptSummaryHtml } from "./message-templates";
import {
  sendAdminNewOrderAlert,
  sendTemplatedEmail,
  sendTemplatedWhatsApp,
} from "./outgoing-messages";
import { mutateStore, readStore } from "./admin/store";
import type { AdminOrder } from "./admin/types";
import type { WhatsAppDispatchResult } from "./whatsapp";

export interface OrderConfirmationResult {
  whatsapp: WhatsAppDispatchResult;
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

function resolveWhatsAppPublicBaseUrl(requestOrigin?: string): string | null {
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
  return null;
}

/**
 * Idempotently sends the order confirmation message and PDF receipt via
 * Meta WhatsApp Cloud API and email once payment succeeds, using the
 * admin-editable `order_confirmation` template, and alerts the admin team.
 */
export async function dispatchOrderConfirmation(
  order: AdminOrder,
  requestOrigin?: string,
): Promise<OrderConfirmationResult> {
  const appBaseUrl = resolvePublicAppUrl(requestOrigin);
  const publicWhatsAppBase = resolveWhatsAppPublicBaseUrl(requestOrigin);

  const receiptUrl = `${appBaseUrl}/orders/${order.id}/receipt`;
  const downloadUrl = `${appBaseUrl}/api/orders/${order.id}/receipt?download=1`;

  const whatsappReceiptUrl = `${publicWhatsAppBase ?? "https://smartmushroom.co.ke"}/orders/${order.id}/receipt`;
  const whatsappPdfUrl = publicWhatsAppBase
    ? `${publicWhatsAppBase}/api/orders/${order.id}/receipt?download=1`
    : undefined;

  // Prevent duplicate dispatches if both Daraja callback and status polling fire
  if (order.confirmationSentAt) {
    return {
      whatsapp: { sent: true, status: "Already dispatched" },
      email: { sent: true },
      receiptUrl,
      downloadUrl,
    };
  }

  const store = await readStore().catch(() => null);
  const storeName = store?.settings.storeName?.trim() || "SmartMushroom";
  const firstName = order.customerName.split(" ")[0] || "Customer";
  const txCode = order.mpesaReceiptNumber || order.paymentReference || "Confirmed";
  const paidTime = formatEastAfricaDateTime(
    order.paidAt || order.updatedAt || order.createdAt,
  );
  const itemsList = order.items
    .map((item) => `• ${item.name} × ${item.quantity} (${formatKsh(item.lineTotal)})`)
    .join("\n");
  const itemsInline = order.items
    .map((item) => `${item.name} x${item.quantity}`)
    .join(", ");
  const fulfilmentDetails =
    order.pickupOption === "jkuat"
      ? "Pickup: JHUB Africa, JKUAT Main Campus, Juja"
      : `Delivery: ${[order.town, order.county].filter(Boolean).join(", ")}`;

  const sharedVars = {
    customerName: order.customerName,
    firstName,
    orderReference: order.reference,
    mpesaCode: txCode,
    totalPaid: formatKsh(order.total),
    paidTime,
    fulfilmentDetails,
    itemsList,
    itemsInline,
    receiptUrl,
    downloadUrl,
    storeName,
  };

  // Generate the official SmartMushroom PDF receipt once and reuse for both Email & WhatsApp
  let pdfBytes: Uint8Array | undefined;
  const safeRef = order.reference.replace(/[^a-zA-Z0-9-_]/g, "");
  const pdfFilename = `SmartMushroom-Receipt-${safeRef || order.id}.pdf`;
  try {
    pdfBytes = await generateReceiptPdf(order);
  } catch (pdfErr) {
    console.warn(
      `[notifications] Could not generate PDF receipt for ${order.reference}:`,
      (pdfErr as Error)?.message,
    );
  }

  const extraReceiptHtml = buildOrderReceiptSummaryHtml({
    items: order.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      lineTotalFormatted: formatKsh(item.lineTotal),
    })),
    totalFormatted: formatKsh(order.total),
    paymentLabel: order.paymentMethod === "card" ? "Card" : "M-Pesa",
  });

  const [whatsapp, email] = await Promise.all([
    sendTemplatedWhatsApp({
      templateId: "order_confirmation",
      to: order.phone,
      variables: {
        ...sharedVars,
        receiptUrl: whatsappReceiptUrl,
      },
      pdfBytes,
      pdfFilename,
      pdfUrl: whatsappPdfUrl,
      pdfCaption: `Official SmartMushroom Payment Receipt (${order.reference})`,
    }),
    sendTemplatedEmail({
      templateId: "order_confirmation",
      to: order.email,
      variables: sharedVars,
      extraHtml: extraReceiptHtml,
      attachments: pdfBytes
        ? [
            {
              filename: pdfFilename,
              content: Buffer.from(pdfBytes),
              contentType: "application/pdf",
            },
          ]
        : undefined,
    }),
  ]);

  if (!whatsapp.sent && !whatsapp.skipped) {
    console.error(
      `[WhatsApp] Receipt dispatch failed for order ${order.reference}:`,
      whatsapp.error || whatsapp.status,
    );
  } else if (whatsapp.sent) {
    console.info(
      `[WhatsApp] Receipt delivered for order ${order.reference} (msg=${whatsapp.messageId ?? "ok"}, pdf=${whatsapp.documentSent ? "attached" : "link-only"})`,
    );
  }

  if (!email.sent && !email.skipped) {
    console.error(
      `[Receipt Email] Email failed for order ${order.reference}:`,
      email.error,
    );
  }

  // Send internal admin new-order alert in the background (non-blocking)
  void sendAdminNewOrderAlert({ order, requestOrigin }).catch((err) => {
    console.warn("[notifications] Admin new-order alert failed:", (err as Error)?.message);
  });

  // Stamp confirmationSentAt once at least one channel succeeded (or both are intentionally skipped)
  if (whatsapp.sent || email.sent || (whatsapp.skipped && email.skipped)) {
    try {
      await mutateStore((s) => {
        const target = s.orders.find((o) => o.id === order.id);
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

  return { whatsapp, email, receiptUrl, downloadUrl };
}
