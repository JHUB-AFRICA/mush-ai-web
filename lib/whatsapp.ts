/**
 * WhatsApp Order Receipt Helper (Meta WhatsApp Cloud API + wa.me direct fallback).
 *
 * When WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID are configured in .env.local,
 * receipts are dispatched automatically via Meta's WhatsApp Cloud API.
 * Direct `https://wa.me/...` links are also generated for instant 1-click sharing from
 * the Receipt page and the Admin Orders console.
 */
import { formatKsh } from "@/lib/format";
import type { AdminOrder } from "./admin/types";

export interface WhatsAppDispatchResult {
  sent: boolean;
  skipped?: boolean;
  messageId?: string;
  status?: string;
  whatsappUrl?: string;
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

export function buildOrderReceiptWhatsAppUrl(
  phone: string,
  message: string,
): string | null {
  const recipient = formatWhatsAppPhone(phone);
  if (!recipient) return null;
  return `https://wa.me/${recipient}?text=${encodeURIComponent(message)}`;
}

export async function sendWhatsAppReceipt(params: {
  to: string;
  message: string;
}): Promise<WhatsAppDispatchResult> {
  const recipient = formatWhatsAppPhone(params.to);
  if (!recipient) {
    return {
      sent: false,
      error: `Invalid phone number for WhatsApp: ${params.to}`,
    };
  }

  const whatsappUrl = `https://wa.me/${recipient}?text=${encodeURIComponent(
    params.message,
  )}`;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = (process.env.WHATSAPP_API_VERSION || "v21.0").trim();

  if (!accessToken || !phoneNumberId) {
    console.info(
      `[WhatsApp] Cloud API credentials not configured. Ready WhatsApp receipt link for +${recipient}: ${whatsappUrl}`,
    );
    return {
      sent: false,
      skipped: true,
      whatsappUrl,
      status:
        "Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in .env.local to auto-dispatch WhatsApp receipts",
    };
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "text",
        text: {
          preview_url: true,
          body: params.message,
        },
      }),
    });

    const data = (await response.json().catch(() => null)) as {
      messages?: Array<{ id?: string; message_status?: string }>;
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      return {
        sent: false,
        whatsappUrl,
        error:
          data?.error?.message ||
          `WhatsApp Cloud API returned HTTP ${response.status}`,
      };
    }

    const firstMessage = data?.messages?.[0];
    return {
      sent: true,
      whatsappUrl,
      messageId: firstMessage?.id,
      status: firstMessage?.message_status ?? "accepted",
    };
  } catch (err) {
    return {
      sent: false,
      whatsappUrl,
      error: (err as Error)?.message || "WhatsApp Cloud API network error",
    };
  }
}
