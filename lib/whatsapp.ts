/**
 * Automatic WhatsApp Order Confirmation & PDF Receipt Dispatcher (Meta WhatsApp Cloud API).
 *
 * Configure WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in .env.local.
 * - Sends an automatic payment confirmation message on payment completion.
 * - Generates the official SmartMushroom PDF receipt via `generateReceiptPdf(order)` and
 *   uploads it directly to Meta's WhatsApp Media API so the exact branded PDF document
 *   is delivered inside WhatsApp (works both locally on localhost and in production).
 * - Supports approved Utility Templates (via WHATSAPP_TEMPLATE_NAME) for cold outreach
 *   outside the 24-hour customer-initiated WhatsApp window.
 */
import dns from "node:dns";
import { formatKsh } from "@/lib/format";
import { generateReceiptPdf } from "@/lib/receipt-pdf";
import type { AdminOrder } from "./admin/types";

// Prefer IPv4 so Meta Graph API calls don't stall on unreachable IPv6 routes.
dns.setDefaultResultOrder("ipv4first");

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
    | "customerName"
    | "reference"
    | "items"
    | "total"
    | "mpesaReceiptNumber"
    | "paymentReference"
    | "pickupOption"
    | "town"
    | "county"
  >,
  receiptUrl: string,
): string {
  const firstName = order.customerName.split(" ")[0] || "Customer";
  const txCode =
    order.mpesaReceiptNumber || order.paymentReference || "Confirmed";
  const itemSummary = order.items
    .map((item) => `• ${item.name} × ${item.quantity} (${formatKsh(item.lineTotal)})`)
    .join("\n");
  const fulfilment =
    order.pickupOption === "jkuat"
      ? "Pickup: JHUB Africa, JKUAT Main Campus, Juja"
      : `Delivery: ${[order.town, order.county].filter(Boolean).join(", ")}`;

  return [
    `Hi ${firstName}, thank you for your SmartMushroom order!`,
    ``,
    `*Order Confirmed:* ${order.reference}`,
    `*M-Pesa Code:* ${txCode}`,
    `*Total Paid:* ${formatKsh(order.total)}`,
    fulfilment,
    ``,
    `*Items:*`,
    itemSummary,
    ``,
    `Your official PDF receipt is attached below. You can also view it online here: ${receiptUrl}`,
  ].join("\n");
}

function describeFetchError(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = (err as Error & { cause?: unknown }).cause;
  if (cause instanceof Error) {
    const code = (cause as Error & { code?: string }).code;
    return code ? `${err.message} (${code}: ${cause.message})` : `${err.message} (${cause.message})`;
  }
  if (cause && typeof cause === "object" && "code" in cause) {
    return `${err.message} (${String((cause as { code?: unknown }).code)})`;
  }
  return err.message;
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  attempts = 3,
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (response.status >= 500 && attempt < attempts) {
        await new Promise((r) => setTimeout(r, 700 * attempt));
        continue;
      }
      return response;
    } catch (err) {
      clearTimeout(timeout);
      lastError = err;
      if (attempt < attempts) {
        await new Promise((r) => setTimeout(r, 700 * attempt));
      }
    }
  }
  throw lastError;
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
  const response = await fetchWithRetry(endpoint, {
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

/**
 * Uploads a generated PDF receipt directly to Meta's WhatsApp Media API.
 * Works from localhost AND production without requiring Meta to fetch a public URL.
 */
async function uploadWhatsAppPdfMedia(params: {
  apiVersion: string;
  phoneNumberId: string;
  accessToken: string;
  pdfBytes: Uint8Array;
  filename: string;
}): Promise<{ id?: string; error?: string }> {
  const mediaEndpoint = `https://graph.facebook.com/${params.apiVersion}/${params.phoneNumberId}/media`;
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", "application/pdf");
  const blob = new Blob([Buffer.from(params.pdfBytes)], {
    type: "application/pdf",
  });
  form.append("file", blob, params.filename);

  const response = await fetchWithRetry(mediaEndpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
    },
    body: form,
  });

  const data = (await response.json().catch(() => null)) as {
    id?: string;
    error?: { message?: string };
  } | null;

  if (!response.ok || !data?.id) {
    return {
      error:
        data?.error?.message ||
        `WhatsApp Media upload returned HTTP ${response.status}`,
    };
  }

  return { id: data.id };
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
}

export interface SendWhatsAppMessageParams {
  to: string;
  text: string;
  templateName?: string;
  templateLanguage?: string;
  templateParameters?: string[];
  hasDocumentHeader?: boolean;
  pdfBytes?: Uint8Array;
  pdfFilename?: string;
  pdfUrl?: string;
  pdfCaption?: string;
}

/**
 * Sends a WhatsApp message via Meta Cloud API.
 * - When `templateName` is provided, sends an approved Meta template (`type: "template"`),
 *   which is required in production outside the 24-hour customer service window.
 * - Otherwise sends a free-form text message (`type: "text"`), suitable inside 24h windows
 *   or test/sandbox environments.
 */
export async function sendWhatsAppMessage(
  params: SendWhatsAppMessageParams,
): Promise<WhatsAppDispatchResult & { mode?: "template" | "text" }> {
  const recipient = formatWhatsAppPhone(params.to);
  if (!recipient) {
    return {
      sent: false,
      error: `Invalid phone number for WhatsApp: ${params.to}`,
    };
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = (process.env.WHATSAPP_API_VERSION || "v25.0").trim();
  const templateName = params.templateName?.trim();
  const templateLang = (params.templateLanguage || process.env.WHATSAPP_TEMPLATE_LANG || "en_US").trim();

  if (!accessToken || !phoneNumberId) {
    console.info(
      `[WhatsApp] Cloud API credentials not configured. Would auto-send to +${recipient}:\n${params.text}`,
    );
    return {
      sent: false,
      skipped: true,
      mode: templateName ? "template" : "text",
      status:
        "Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in .env.local to enable automatic WhatsApp messages",
    };
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
  const pdfFilename = params.pdfFilename || "SmartMushroom-Document.pdf";

  try {
    let uploadedMediaId: string | undefined;
    if (params.pdfBytes) {
      try {
        const uploadResult = await uploadWhatsAppPdfMedia({
          apiVersion,
          phoneNumberId,
          accessToken,
          pdfBytes: params.pdfBytes,
          filename: pdfFilename,
        });
        if (uploadResult.id) {
          uploadedMediaId = uploadResult.id;
        } else {
          console.warn(`[WhatsApp] PDF media upload warning:`, uploadResult.error);
        }
      } catch (pdfErr) {
        console.warn(`[WhatsApp] Could not upload PDF media:`, describeFetchError(pdfErr));
      }
    }

    let primaryPayload: Record<string, unknown>;
    let pdfSentInsideTemplate = false;
    const mode: "template" | "text" = templateName ? "template" : "text";

    if (templateName) {
      const components: Array<Record<string, unknown>> = [];

      if (params.hasDocumentHeader && (uploadedMediaId || params.pdfUrl)) {
        components.push({
          type: "header",
          parameters: [
            {
              type: "document",
              document: uploadedMediaId
                ? { id: uploadedMediaId, filename: pdfFilename }
                : { link: params.pdfUrl, filename: pdfFilename },
            },
          ],
        });
        pdfSentInsideTemplate = true;
      }

      if (templateName !== "hello_world" && params.templateParameters?.length) {
        components.push({
          type: "body",
          parameters: params.templateParameters.map((val) => ({
            type: "text",
            text: val,
          })),
        });
      }

      primaryPayload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "template",
        template: {
          name: templateName,
          language: { code: templateLang },
          ...(components.length > 0 ? { components } : {}),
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
          body: params.text,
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
        mode,
        error: primaryResult.error,
      };
    }

    let documentSent = pdfSentInsideTemplate;
    let documentMessageId: string | undefined = pdfSentInsideTemplate
      ? primaryResult.messageId
      : undefined;

    if (!pdfSentInsideTemplate && (uploadedMediaId || params.pdfUrl)) {
      const caption = params.pdfCaption || "Official SmartMushroom Document";
      const documentPayload = uploadedMediaId
        ? { id: uploadedMediaId, filename: pdfFilename, caption }
        : { link: params.pdfUrl, filename: pdfFilename, caption };

      const docResult = await postWhatsAppGraphMessage(endpoint, accessToken, {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "document",
        document: documentPayload,
      });

      if (docResult.ok) {
        documentSent = true;
        documentMessageId = docResult.messageId;
      } else {
        console.warn(`[WhatsApp] PDF attachment failed:`, docResult.error);
      }
    }

    return {
      sent: true,
      mode,
      messageId: primaryResult.messageId,
      documentSent,
      documentMessageId,
      status: primaryResult.status,
    };
  } catch (err) {
    return {
      sent: false,
      mode: templateName ? "template" : "text",
      error: describeFetchError(err) || "WhatsApp Cloud API network error",
    };
  }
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
  const apiVersion = (process.env.WHATSAPP_API_VERSION || "v25.0").trim();
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim();
  const templateLang = (process.env.WHATSAPP_TEMPLATE_LANG || "en_US").trim();
  const templateHasDocHeader =
    process.env.WHATSAPP_TEMPLATE_HAS_DOCUMENT_HEADER === "true";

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
  const pdfFilename = `SmartMushroom-Receipt-${params.order.reference}.pdf`;

  try {
    // Generate and upload the official SmartMushroom PDF receipt directly to Meta Media API
    let uploadedMediaId: string | undefined;
    try {
      const pdfBytes = await generateReceiptPdf(params.order);
      const uploadResult = await uploadWhatsAppPdfMedia({
        apiVersion,
        phoneNumberId,
        accessToken,
        pdfBytes,
        filename: pdfFilename,
      });
      if (uploadResult.id) {
        uploadedMediaId = uploadResult.id;
      } else {
        console.warn(
          `[WhatsApp] PDF media upload warning for ${params.order.reference}:`,
          uploadResult.error,
        );
      }
    } catch (pdfErr) {
      console.warn(
        `[WhatsApp] Could not generate/upload PDF receipt for ${params.order.reference}:`,
        describeFetchError(pdfErr),
      );
    }

    // 1. Send confirmation message (approved Utility Template if configured, otherwise formatted text)
    let primaryPayload: Record<string, unknown>;
    let pdfSentInsideTemplate = false;

    if (templateName) {
      const firstName = params.order.customerName.split(" ")[0] || "Customer";
      const txCode =
        params.order.mpesaReceiptNumber ||
        params.order.paymentReference ||
        "Confirmed";
      const itemSummary = params.order.items
        .map((item) => `${item.name} x${item.quantity}`)
        .join(", ");

      const components: Array<Record<string, unknown>> = [];

      if (templateHasDocHeader && (uploadedMediaId || params.pdfUrl)) {
        components.push({
          type: "header",
          parameters: [
            {
              type: "document",
              document: uploadedMediaId
                ? { id: uploadedMediaId, filename: pdfFilename }
                : { link: params.pdfUrl, filename: pdfFilename },
            },
          ],
        });
        pdfSentInsideTemplate = true;
      }

      if (templateName !== "hello_world") {
        components.push({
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
        });
      }

      primaryPayload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "template",
        template: {
          name: templateName,
          language: { code: templateLang },
          ...(components.length > 0 ? { components } : {}),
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

    // 2. Send the official SmartMushroom PDF receipt document if not already attached in template header
    let documentSent = pdfSentInsideTemplate;
    let documentMessageId: string | undefined = pdfSentInsideTemplate
      ? primaryResult.messageId
      : undefined;

    if (!pdfSentInsideTemplate && (uploadedMediaId || params.pdfUrl)) {
      const documentPayload = uploadedMediaId
        ? {
            id: uploadedMediaId,
            filename: pdfFilename,
            caption: `Official SmartMushroom Payment Receipt (${params.order.reference})`,
          }
        : {
            link: params.pdfUrl,
            filename: pdfFilename,
            caption: `Official SmartMushroom Payment Receipt (${params.order.reference})`,
          };

      const docResult = await postWhatsAppGraphMessage(endpoint, accessToken, {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "document",
        document: documentPayload,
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
      error: describeFetchError(err) || "WhatsApp Cloud API network error",
    };
  }
}
