import { formatKsh } from "./format";
import { isSmtpConfigured, sendMail, type MailAttachment, type MailDispatchResult } from "./mailer";
import {
  buildOrderReceiptSummaryHtml,
  buildSampleVariables,
  buildTemplateEmailHtml,
  getDefaultTemplate,
  renderTemplateString,
  resolveWhatsAppParameters,
} from "./message-templates";
import { mutateStore, readStore } from "./admin/store";
import type {
  AdminOrder,
  AdminProduct,
  OutgoingMessageLog,
  OutgoingMessageTemplate,
  OutgoingTemplateId,
} from "./admin/types";
import {
  formatWhatsAppPhone,
  sendWhatsAppMessage,
  type WhatsAppDispatchResult,
} from "./whatsapp";

const MAX_OUTGOING_LOGS = 100;

function resolveAppBaseUrl(requestOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (requestOrigin) return requestOrigin.replace(/\/$/, "");
  return "https://smartmushroom.co.ke";
}

function formatEastAfricaNow(iso?: string): string {
  try {
    return new Intl.DateTimeFormat("en-KE", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Nairobi",
    }).format(iso ? new Date(iso) : new Date());
  } catch {
    return iso || new Date().toISOString();
  }
}

export async function getTemplateById(
  id: OutgoingTemplateId,
): Promise<OutgoingMessageTemplate> {
  try {
    const store = await readStore();
    const found = store.messageTemplates?.find((t) => t.id === id);
    if (found) return found;
  } catch {
    // Fall through to default template
  }
  return getDefaultTemplate(id);
}

export async function recordOutgoingLog(
  entry: Omit<OutgoingMessageLog, "id" | "sentAt">,
): Promise<void> {
  try {
    await mutateStore((store) => {
      const list = Array.isArray(store.outgoingLogs) ? store.outgoingLogs : [];
      list.unshift({
        ...entry,
        id: `out-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        sentAt: new Date().toISOString(),
      });
      store.outgoingLogs = list.slice(0, MAX_OUTGOING_LOGS);
    });
  } catch (err) {
    console.warn("[outgoing-messages] Could not record log:", (err as Error)?.message);
  }
}

export async function sendTemplatedEmail(params: {
  templateId: OutgoingTemplateId;
  to: string;
  variables: Record<string, string | number | undefined | null>;
  replyTo?: string;
  attachments?: MailAttachment[];
  extraHtml?: string;
  htmlOverride?: string;
  forceEvenIfDisabled?: boolean;
}): Promise<MailDispatchResult> {
  const template = await getTemplateById(params.templateId);

  if (!params.forceEvenIfDisabled && !template.email.enabled) {
    return { sent: false, skipped: true };
  }

  const recipient = params.to.trim();
  if (!recipient || !recipient.includes("@")) {
    return { sent: false, skipped: true, error: "Invalid recipient email address" };
  }

  const subject = renderTemplateString(template.email.subject, params.variables);
  const heading = renderTemplateString(template.email.heading, params.variables);
  const body = renderTemplateString(template.email.body, params.variables);
  const ctaLabel = template.email.ctaLabel
    ? renderTemplateString(template.email.ctaLabel, params.variables)
    : undefined;
  const ctaUrl = template.email.ctaUrl
    ? renderTemplateString(template.email.ctaUrl, params.variables)
    : undefined;
  const footerNote = template.email.footerNote
    ? renderTemplateString(template.email.footerNote, params.variables)
    : undefined;

  const html =
    params.htmlOverride ||
    buildTemplateEmailHtml({
      template,
      variables: params.variables,
      logoUrl: `${resolveAppBaseUrl()}/smartmushroom_logo.png`,
      extraHtml: params.extraHtml,
    });

  const textParts = [heading, "", body];
  if (ctaLabel && ctaUrl) {
    textParts.push("", `${ctaLabel}: ${ctaUrl}`);
  }
  if (footerNote) {
    textParts.push("", footerNote);
  }
  const text = textParts.join("\n");

  const result = await sendMail({
    to: recipient,
    subject,
    html,
    text,
    replyTo: params.replyTo,
    attachments: params.attachments,
  });

  await recordOutgoingLog({
    templateId: template.id,
    templateName: template.name,
    channel: "email",
    recipient,
    subject,
    preview: body.slice(0, 160),
    bodyText: text,
    html,
    status: result.sent ? "sent" : result.skipped ? "skipped" : "failed",
    mode: "smtp",
    error:
      result.error ||
      (result.skipped && !isSmtpConfigured()
        ? "SMTP not configured (SMTP_USER / SMTP_PASS)"
        : undefined),
  });

  return result;
}

export async function sendTemplatedWhatsApp(params: {
  templateId: OutgoingTemplateId;
  to: string;
  variables: Record<string, string | number | undefined | null>;
  pdfBytes?: Uint8Array;
  pdfFilename?: string;
  pdfUrl?: string;
  pdfCaption?: string;
  forceEvenIfDisabled?: boolean;
}): Promise<WhatsAppDispatchResult & { mode?: "template" | "text" }> {
  const template = await getTemplateById(params.templateId);

  if (!template.whatsapp.supported) {
    return { sent: false, skipped: true, status: "WhatsApp not supported for this template" };
  }

  if (!params.forceEvenIfDisabled && !template.whatsapp.enabled) {
    return { sent: false, skipped: true };
  }

  const normalizedPhone = formatWhatsAppPhone(params.to);
  if (!normalizedPhone) {
    return { sent: false, error: `Invalid phone number for WhatsApp: ${params.to}` };
  }

  const fallbackText = renderTemplateString(
    template.whatsapp.fallbackBody,
    params.variables,
  );
  const envFallbackTemplate =
    params.templateId === "order_confirmation"
      ? process.env.WHATSAPP_TEMPLATE_NAME?.trim()
      : undefined;
  const metaTemplateName =
    template.whatsapp.metaTemplateName.trim() || envFallbackTemplate || undefined;
  const templateParameters = resolveWhatsAppParameters(
    template.whatsapp,
    params.variables,
  );
  const hasDocHeader =
    template.whatsapp.hasDocumentHeader ||
    (params.templateId === "order_confirmation" &&
      process.env.WHATSAPP_TEMPLATE_HAS_DOCUMENT_HEADER === "true");

  const result = await sendWhatsAppMessage({
    to: params.to,
    text: fallbackText,
    templateName: metaTemplateName,
    templateLanguage: template.whatsapp.metaTemplateLanguage || "en_US",
    templateParameters,
    hasDocumentHeader: hasDocHeader,
    pdfBytes: params.pdfBytes,
    pdfFilename: params.pdfFilename,
    pdfUrl: params.pdfUrl,
    pdfCaption: params.pdfCaption,
  });

  await recordOutgoingLog({
    templateId: template.id,
    templateName: template.name,
    channel: "whatsapp",
    recipient: `+${normalizedPhone}`,
    preview: fallbackText.slice(0, 160),
    bodyText: fallbackText,
    status: result.sent ? "sent" : result.skipped ? "skipped" : "failed",
    mode: result.mode,
    error: result.error || (result.skipped ? result.status : undefined),
  });

  return result;
}

function buildOrderVariables(order: AdminOrder, requestOrigin?: string) {
  const appBaseUrl = resolveAppBaseUrl(requestOrigin);
  const firstName = order.customerName.split(" ")[0] || "Customer";
  const txCode = order.mpesaReceiptNumber || order.paymentReference || "Confirmed";
  const itemsList = order.items
    .map((item) => `• ${item.name} × ${item.quantity} (${formatKsh(item.lineTotal)})`)
    .join("\n");
  const itemsInline = order.items
    .map((item) => `${item.name} x${item.quantity}`)
    .join(", ");
  const fulfilmentDetails =
    order.pickupOption === "jkuat"
      ? "Pickup: JHUB Africa, JKUAT Main Campus, Juja"
      : `Delivery: ${[order.address, order.town, order.county].filter(Boolean).join(", ")}`;
  const primaryProduct = order.items[0];

  return {
    customerName: order.customerName,
    firstName,
    customerPhone: order.phone,
    customerEmail: order.email,
    orderReference: order.reference,
    mpesaCode: txCode,
    totalPaid: formatKsh(order.total),
    totalAmount: formatKsh(order.total),
    paidTime: formatEastAfricaNow(order.paidAt || order.updatedAt || order.createdAt),
    fulfilmentDetails,
    itemsList,
    itemsInline,
    receiptUrl: `${appBaseUrl}/orders/${order.id}/receipt`,
    downloadUrl: `${appBaseUrl}/api/orders/${order.id}/receipt?download=1`,
    paymentUrl: `${appBaseUrl}/payment?orderId=${encodeURIComponent(order.id)}`,
    checkoutUrl: `${appBaseUrl}/payment?orderId=${encodeURIComponent(order.id)}`,
    shopUrl: `${appBaseUrl}/shop`,
    adminOrderUrl: `${appBaseUrl}/admin/orders?order=${encodeURIComponent(order.id)}`,
    primaryProductName: primaryProduct?.name || "SmartMushroom order",
    reviewUrl: primaryProduct
      ? `${appBaseUrl}/shop/${encodeURIComponent(primaryProduct.productId)}#reviews`
      : `${appBaseUrl}/shop`,
  };
}

/**
 * 1. Contact Form Automations:
 *    - Instant auto-reply to customer
 *    - Forward inquiry to supportEmail with replyTo set to customer
 */
export async function sendContactFormAutomations(params: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<{ autoReply: MailDispatchResult; adminForward: MailDispatchResult }> {
  const store = await readStore();
  const supportEmail =
    store.settings.supportEmail?.trim() ||
    store.admin.email?.trim() ||
    process.env.SMTP_USER?.trim() ||
    "";
  const storeName = store.settings.storeName?.trim() || "SmartMushroom";
  const firstName = params.name.trim().split(/\s+/)[0] || params.name;

  const [autoReply, adminForward] = await Promise.all([
    sendTemplatedEmail({
      templateId: "contact_auto_reply",
      to: params.email,
      replyTo: supportEmail || undefined,
      variables: {
        senderName: params.name,
        firstName,
        senderEmail: params.email,
        subject: params.subject,
        supportEmail: supportEmail || "support@smartmushroom.co.ke",
        storeName,
      },
    }),
    supportEmail
      ? sendTemplatedEmail({
          templateId: "contact_admin_forward",
          to: supportEmail,
          replyTo: params.email,
          variables: {
            senderName: params.name,
            senderEmail: params.email,
            subject: params.subject,
            message: params.message,
            submittedAt: formatEastAfricaNow(),
          },
        })
      : Promise.resolve({ sent: false, skipped: true } as MailDispatchResult),
  ]);

  return { autoReply, adminForward };
}

/**
 * 2. Newsletter Welcome Email
 */
export async function sendNewsletterWelcomeEmail(params: {
  email: string;
  requestOrigin?: string;
}): Promise<MailDispatchResult> {
  const store = await readStore();
  const appBaseUrl = resolveAppBaseUrl(params.requestOrigin);
  return sendTemplatedEmail({
    templateId: "newsletter_welcome",
    to: params.email,
    variables: {
      subscriberEmail: params.email,
      shopUrl: `${appBaseUrl}/shop`,
      storeName: store.settings.storeName?.trim() || "SmartMushroom",
    },
  });
}

/**
 * 3. Order Fulfilment & Status Updates:
 *    - picked_up (+ optional post-pickup review_request)
 *    - cancelled
 *    - payment_failed
 */
export async function sendOrderStatusUpdateNotifications(params: {
  order: AdminOrder;
  type: "picked_up" | "cancelled" | "payment_failed";
  requestOrigin?: string;
}): Promise<void> {
  const store = await readStore();
  const baseVars = {
    ...buildOrderVariables(params.order, params.requestOrigin),
    storeName: store.settings.storeName?.trim() || "SmartMushroom",
    supportEmail: store.settings.supportEmail?.trim() || "support@smartmushroom.co.ke",
  };

  const templateId: OutgoingTemplateId =
    params.type === "picked_up"
      ? "order_picked_up"
      : params.type === "cancelled"
        ? "order_cancelled"
        : "payment_failed";

  await Promise.allSettled([
    params.order.email
      ? sendTemplatedEmail({
          templateId,
          to: params.order.email,
          variables: baseVars,
        })
      : Promise.resolve(),
    params.order.phone
      ? sendTemplatedWhatsApp({
          templateId,
          to: params.order.phone,
          variables: baseVars,
        })
      : Promise.resolve(),
  ]);

  // Also trigger post-pickup review request when order is collected
  if (params.type === "picked_up") {
    await Promise.allSettled([
      params.order.email
        ? sendTemplatedEmail({
            templateId: "review_request",
            to: params.order.email,
            variables: baseVars,
          })
        : Promise.resolve(),
      params.order.phone
        ? sendTemplatedWhatsApp({
            templateId: "review_request",
            to: params.order.phone,
            variables: baseVars,
          })
        : Promise.resolve(),
    ]);
  }
}

/**
 * 4. Abandoned Cart Recovery (one-click Email / WhatsApp from admin dashboard)
 */
export async function sendAbandonedCartRecovery(params: {
  order: AdminOrder;
  channels: Array<"email" | "whatsapp">;
  requestOrigin?: string;
}): Promise<{
  email?: MailDispatchResult;
  whatsapp?: WhatsAppDispatchResult;
}> {
  const store = await readStore();
  const vars = {
    ...buildOrderVariables(params.order, params.requestOrigin),
    storeName: store.settings.storeName?.trim() || "SmartMushroom",
  };

  const results: { email?: MailDispatchResult; whatsapp?: WhatsAppDispatchResult } = {};

  if (params.channels.includes("email") && params.order.email) {
    results.email = await sendTemplatedEmail({
      templateId: "abandoned_cart",
      to: params.order.email,
      variables: vars,
      forceEvenIfDisabled: true,
    });
  }

  if (params.channels.includes("whatsapp") && params.order.phone) {
    results.whatsapp = await sendTemplatedWhatsApp({
      templateId: "abandoned_cart",
      to: params.order.phone,
      variables: vars,
      forceEvenIfDisabled: true,
    });
  }

  return results;
}

/**
 * 5. Internal Admin Alert — New Paid Order
 */
export async function sendAdminNewOrderAlert(params: {
  order: AdminOrder;
  requestOrigin?: string;
}): Promise<MailDispatchResult> {
  const store = await readStore();
  if (!store.settings.orderNotifications) {
    return { sent: false, skipped: true };
  }
  const recipient =
    store.settings.supportEmail?.trim() || store.admin.email?.trim() || "";
  if (!recipient) return { sent: false, skipped: true };

  return sendTemplatedEmail({
    templateId: "admin_new_order_alert",
    to: recipient,
    variables: buildOrderVariables(params.order, params.requestOrigin),
  });
}

/**
 * 6. Internal Admin Alert — Low Stock Product
 */
export async function sendAdminLowStockAlert(params: {
  product: AdminProduct;
  requestOrigin?: string;
}): Promise<MailDispatchResult> {
  const store = await readStore();
  if (!store.settings.lowStockNotifications) {
    return { sent: false, skipped: true };
  }
  const threshold = store.settings.lowStockThreshold ?? 10;
  if (params.product.stock > threshold) {
    return { sent: false, skipped: true };
  }
  const recipient =
    store.settings.supportEmail?.trim() || store.admin.email?.trim() || "";
  if (!recipient) return { sent: false, skipped: true };

  const appBaseUrl = resolveAppBaseUrl(params.requestOrigin);
  return sendTemplatedEmail({
    templateId: "admin_low_stock_alert",
    to: recipient,
    variables: {
      productName: params.product.name,
      productSku: params.product.sku,
      currentStock: String(params.product.stock),
      threshold: String(threshold),
      adminProductUrl: `${appBaseUrl}/admin/products?product=${encodeURIComponent(params.product.id)}`,
    },
  });
}

/**
 * 7. Admin Team Invitation Email
 */
export async function sendAdminInviteTemplatedEmail(params: {
  to: string;
  name?: string;
  invitedBy: string;
  temporaryPassword: string;
  loginUrl: string;
}): Promise<MailDispatchResult> {
  return sendTemplatedEmail({
    templateId: "admin_invite",
    to: params.to,
    variables: {
      recipientName: params.name?.trim() || "Admin",
      recipientEmail: params.to,
      invitedBy: params.invitedBy,
      temporaryPassword: params.temporaryPassword,
      loginUrl: params.loginUrl,
    },
    forceEvenIfDisabled: true,
  });
}

/**
 * 8. Test Send any template using sample variables
 */
export async function sendTestTemplateMessage(params: {
  templateId: OutgoingTemplateId;
  email?: string;
  phone?: string;
}): Promise<{
  email?: MailDispatchResult;
  whatsapp?: WhatsAppDispatchResult;
}> {
  const template = await getTemplateById(params.templateId);
  const sampleVars = buildSampleVariables(template);
  const result: { email?: MailDispatchResult; whatsapp?: WhatsAppDispatchResult } = {};

  if (params.email?.trim()) {
    const extraHtml =
      params.templateId === "order_confirmation"
        ? buildOrderReceiptSummaryHtml({
            items: [
              { name: "Button Grain Spawn", quantity: 4, lineTotalFormatted: "KSh 8,000" },
              { name: "Pasteurized Substrate", quantity: 2, lineTotalFormatted: "KSh 4,400" },
            ],
            totalFormatted: "KSh 12,400",
            paymentLabel: "M-Pesa",
          })
        : undefined;

    result.email = await sendTemplatedEmail({
      templateId: params.templateId,
      to: params.email.trim(),
      variables: sampleVars,
      extraHtml,
      forceEvenIfDisabled: true,
    });
  }

  if (params.phone?.trim() && template.whatsapp.supported) {
    result.whatsapp = await sendTemplatedWhatsApp({
      templateId: params.templateId,
      to: params.phone.trim(),
      variables: sampleVars,
      forceEvenIfDisabled: true,
    });
  }

  return result;
}
