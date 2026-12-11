/**
 * Automatic WhatsApp Order Confirmation & Receipt Dispatcher (Meta WhatsApp Cloud API).
 *
 * Configure WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in .env.local.
 * - Sends an automatic payment confirmation message on payment completion.
 * - Supports approved Utility Templates (via WHATSAPP_TEMPLATE_NAME) for cold outreach
 *   outside the 24-hour customer-initiated WhatsApp window.
 * - Automatically attaches the generated PDF receipt as a WhatsApp document message
 *   whenever a public HTTPS receipt PDF URL is available.
 */
import { formatKsh } from "@/lib/format";
import type { AdminOrder } from "./admin/types";

export interface WhatsAppDispatchResult {
  sent: boolean;
  skipped?: boolean;
  messageId?: string;
  documentSent?: boolean;
  documentMessageId?: string;
  status?: string;
  error?: string;
}

/**
 * Normalizes a Kenyan or international phone number to WhatsApp E.164 digits
 * without a leading `+` (e.g. "0701804607" -> "254701804607").
 */
export function formatWhatsAppPhone(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("254") && digits.length === 12) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `254${digits.slice(1)}`;
  if ((digits.startsWith("7") || digits.startsWith("1")) && digits.length === 9) {
    return `254${digits}`;
  }
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return null;
}

export function buildOrderReceiptWhatsAppMessage(
  order: Pick<
    AdminOrder,
    "customerName" | "reference" | "items" | "total" | "mpesaReceiptNumber" | "paymentReference"
  >,
  receiptUrl: string,
): string {
  const firstName = order.customerName.split(" ")[0] || "Customer";
  const txCode =
    order.mpesaReceiptNumber || order.paymentReference || "Confirmed";
  const itemSummary = order.items
    .map((item) => `${item.name} x${item.quantity}`)
    .join(", ");

  return [
    `Hi ${firstName}, your SmartMushroom order *${order.reference}* is confirmed!`,
    `Items: ${itemSummary}`,
    `Total Paid: ${formatKsh(order.total)} (M-Pesa: ${txCode})`,
    `View & download your receipt: ${receiptUrl}`,
  ].join("\n");
}

async function postWhatsAppGraphMessage(
  endpoint: string,
  accessToken: string,
  payload: Record<string, unknown>,
): Promise<{
  ok: boolean;
  messageId?: string;
  status?: string;
  error?: string;
}> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => null)) as {
    messages?: Array<{ id?: string; message_status?: string }>;
    error?: { message?: string };
  } | null;

  if (!response.ok) {
    return {
      ok: false,
      error:
        data?.error?.message ||
        `WhatsApp Cloud API returned HTTP ${response.status}`,
    };
  }

  const firstMessage = data?.messages?.[0];
  return {
    ok: true,
    messageId: firstMessage?.id,
    status: firstMessage?.message_status ?? "accepted",
  };
}

export async function sendWhatsAppReceipt(params: {
  to: string;
  order: AdminOrder;
  receiptUrl: string;
  pdfUrl?: string;
}): Promise<WhatsAppDispatchResult> {
  const recipient = formatWhatsAppPhone(params.to);
  if (!recipient) {
    return {
      sent: false,
      error: `Invalid phone number for WhatsApp: ${params.to}`,
    };
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = (process.env.WHATSAPP_API_VERSION || "v21.0").trim();
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim();
  const templateLang = (process.env.WHATSAPP_TEMPLATE_LANG || "en_US").trim();

  const messageText = buildOrderReceiptWhatsAppMessage(
    params.order,
    params.receiptUrl,
  );

  if (!accessToken || !phoneNumberId) {
    console.info(
      `[WhatsApp] Cloud API credentials not configured. Would auto-send to +${recipient}:\n${messageText}`,
    );
    return {
      sent: false,
      skipped: true,
      status:
        "Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in .env.local to enable automatic WhatsApp receipts",
    };
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

  try {
    // 1. Send confirmation message (approved Utility Template if configured, otherwise text message)
    let primaryPayload: Record<string, unknown>;
    if (templateName) {
      const firstName = params.order.customerName.split(" ")[0] || "Customer";
      const txCode =
        params.order.mpesaReceiptNumber ||
        params.order.paymentReference ||
        "Confirmed";
      const itemSummary = params.order.items
        .map((item) => `${item.name} x${item.quantity}`)
        .join(", ");

      primaryPayload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "template",
        template: {
          name: templateName,
          language: { code: templateLang },
          ...(templateName !== "hello_world"
            ? {
                components: [
                  {
                    type: "body",
                    parameters: [
                      { type: "text", text: firstName },
                      { type: "text", text: params.order.reference },
                      { type: "text", text: itemSummary },
                      {
                        type: "text",
                        text: `${formatKsh(params.order.total)} (M-Pesa: ${txCode})`,
                      },
                      { type: "text", text: params.receiptUrl },
                    ],
                  },
                ],
              }
            : {}),
        },
      };
    } else {
      primaryPayload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "text",
        text: {
          preview_url: true,
          body: messageText,
        },
      };
    }

    const primaryResult = await postWhatsAppGraphMessage(
      endpoint,
      accessToken,
      primaryPayload,
    );

    if (!primaryResult.ok) {
      return {
        sent: false,
        error: primaryResult.error,
      };
    }

    // 2. Automatically send the official PDF receipt document when a public HTTPS PDF URL is available
    let documentSent = false;
    let documentMessageId: string | undefined;
    if (params.pdfUrl) {
      const docResult = await postWhatsAppGraphMessage(endpoint, accessToken, {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "document",
        document: {
          link: params.pdfUrl,
          filename: `SmartMushroom-Receipt-${params.order.reference}.pdf`,
          caption: `Official SmartMushroom Receipt (${params.order.reference})`,
        },
      });
      if (docResult.ok) {
        documentSent = true;
        documentMessageId = docResult.messageId;
      } else {
        console.warn(
          `[WhatsApp] PDF receipt attachment failed for ${params.order.reference}:`,
          docResult.error,
        );
      }
    }

    return {
      sent: true,
      messageId: primaryResult.messageId,
      documentSent,
      documentMessageId,
      status: primaryResult.status,
    };
  } catch (err) {
    return {
      sent: false,
      error: (err as Error)?.message || "WhatsApp Cloud API network error",
    };
  }
}
