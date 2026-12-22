import type {
  OutgoingMessageTemplate,
  OutgoingTemplateId,
  OutgoingWhatsAppTemplateConfig,
} from "./admin/types";

const NOW_DEFAULT = "2026-01-01T00:00:00.000Z";

function emailOnlyWhatsApp(): OutgoingWhatsAppTemplateConfig {
  return {
    supported: false,
    enabled: false,
    category: "UTILITY",
    metaTemplateName: "",
    metaTemplateLanguage: "en_US",
    hasDocumentHeader: false,
    parameterMapping: [],
    fallbackBody: "",
  };
}

export const DEFAULT_OUTGOING_TEMPLATES: OutgoingMessageTemplate[] = [
  {
    id: "order_confirmation",
    name: "Order Paid & Receipt",
    description:
      "Sent automatically when M-Pesa payment is confirmed or an order is verified as paid. Includes the official PDF receipt.",
    category: "orders",
    triggerLabel: "Automatic on payment confirmation",
    audience: "customer",
    availableVariables: [
      { key: "customerName", label: "Customer Name", sample: "Wanjiku Njoroge" },
      { key: "firstName", label: "First Name", sample: "Wanjiku" },
      { key: "orderReference", label: "Order Reference", sample: "SM-10421" },
      { key: "mpesaCode", label: "M-Pesa Code", sample: "RQG7X4K92M" },
      { key: "totalPaid", label: "Total Paid", sample: "KSh 12,400" },
      { key: "paidTime", label: "Payment Time", sample: "16 Dec 2026, 09:15 AM" },
      {
        key: "fulfilmentDetails",
        label: "Pickup / Delivery",
        sample: "Pickup: JHUB Africa, JKUAT Main Campus, Juja",
      },
      {
        key: "itemsList",
        label: "Items (Bullet List)",
        sample: "• Button Grain Spawn × 4 (KSh 8,000)\n• Pasteurized Substrate × 2 (KSh 4,400)",
      },
      {
        key: "itemsInline",
        label: "Items (Single Line)",
        sample: "Button Grain Spawn x4, Pasteurized Substrate x2",
      },
      {
        key: "receiptUrl",
        label: "Online Receipt URL",
        sample: "https://smartmushroom.co.ke/orders/ord-1001/receipt",
      },
      {
        key: "downloadUrl",
        label: "PDF Download URL",
        sample: "https://smartmushroom.co.ke/api/orders/ord-1001/receipt?download=1",
      },
      { key: "storeName", label: "Store Name", sample: "SmartMushroom" },
    ],
    email: {
      enabled: true,
      subject: "SmartMushroom Receipt — Order {{orderReference}}",
      heading: "Payment Confirmed — Thank You, {{firstName}}!",
      body: "Hi {{customerName}},\n\nThank you for your {{storeName}} order! Your M-Pesa payment ({{mpesaCode}}) for {{totalPaid}} has been confirmed.\n\nYour official PDF receipt is attached to this email, and your itemized receipt is included below.\n\n{{fulfilmentDetails}}",
      ctaLabel: "View Online Receipt",
      ctaUrl: "{{receiptUrl}}",
      footerNote: "Thank you for ordering from SmartMushroom Kenya · JKUAT & JHUB Africa",
    },
    whatsapp: {
      supported: true,
      enabled: true,
      category: "UTILITY",
      metaTemplateName: "",
      metaTemplateLanguage: "en_US",
      hasDocumentHeader: true,
      parameterMapping: [
        "{{firstName}}",
        "{{orderReference}}",
        "{{itemsInline}}",
        "{{totalPaid}} (M-Pesa: {{mpesaCode}})",
        "{{receiptUrl}}",
      ],
      fallbackBody:
        "Hi {{firstName}}, thank you for your SmartMushroom order!\n\n*Order Confirmed:* {{orderReference}}\n*M-Pesa Code:* {{mpesaCode}}\n*Total Paid:* {{totalPaid}}\n{{fulfilmentDetails}}\n\n*Items:*\n{{itemsList}}\n\nYour official PDF receipt is attached below. You can also view it online here: {{receiptUrl}}",
    },
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "order_picked_up",
    name: "Order Picked Up / Collected",
    description:
      "Sent when an admin marks a paid order as collected or delivered, confirming handover and care tips.",
    category: "orders",
    triggerLabel: "Automatic when order is marked Picked Up",
    audience: "customer",
    availableVariables: [
      { key: "customerName", label: "Customer Name", sample: "Wanjiku Njoroge" },
      { key: "firstName", label: "First Name", sample: "Wanjiku" },
      { key: "orderReference", label: "Order Reference", sample: "SM-10421" },
      { key: "totalPaid", label: "Total Paid", sample: "KSh 12,400" },
      {
        key: "fulfilmentDetails",
        label: "Pickup / Delivery",
        sample: "JKUAT Main Campus — Juja Innovation Farm",
      },
      {
        key: "itemsInline",
        label: "Items Summary",
        sample: "Button Grain Spawn x4, Pasteurized Substrate x2",
      },
      {
        key: "receiptUrl",
        label: "Online Receipt URL",
        sample: "https://smartmushroom.co.ke/orders/ord-1001/receipt",
      },
      { key: "storeName", label: "Store Name", sample: "SmartMushroom" },
    ],
    email: {
      enabled: true,
      subject: "Your SmartMushroom Order {{orderReference}} Has Been Collected",
      heading: "Order {{orderReference}} Completed",
      body: "Hi {{firstName}},\n\nThis is a quick confirmation that your {{storeName}} order ({{orderReference}}) has been picked up / delivered.\n\nItems: {{itemsInline}}\nLocation: {{fulfilmentDetails}}\n\nIf you need any growing tips, substrate handling guidance, or technical support, reply to this email or call us on 0116900601.",
      ctaLabel: "View Order Receipt",
      ctaUrl: "{{receiptUrl}}",
      footerNote: "Happy growing from the SmartMushroom Kenya team!",
    },
    whatsapp: {
      supported: true,
      enabled: true,
      category: "UTILITY",
      metaTemplateName: "",
      metaTemplateLanguage: "en_US",
      hasDocumentHeader: false,
      parameterMapping: ["{{firstName}}", "{{orderReference}}", "{{itemsInline}}"],
      fallbackBody:
        "Hi {{firstName}}, your SmartMushroom order *{{orderReference}}* ({{itemsInline}}) has been marked as collected/delivered.\n\nNeed growing or handling tips? Reply here or call 0116900601. Happy growing!",
    },
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "order_cancelled",
    name: "Order Cancelled",
    description:
      "Notifies the customer if an unpaid or pending order is cancelled from the admin dashboard.",
    category: "orders",
    triggerLabel: "Automatic when order status changes to Cancelled",
    audience: "customer",
    availableVariables: [
      { key: "customerName", label: "Customer Name", sample: "Brian Otieno" },
      { key: "firstName", label: "First Name", sample: "Brian" },
      { key: "orderReference", label: "Order Reference", sample: "SM-10420" },
      { key: "totalAmount", label: "Order Total", sample: "KSh 6,900" },
      {
        key: "itemsInline",
        label: "Items Summary",
        sample: "Fresh Gourmet Button x6, Fresh Punnets x3",
      },
      {
        key: "shopUrl",
        label: "Shop URL",
        sample: "https://smartmushroom.co.ke/shop",
      },
      { key: "supportEmail", label: "Support Email", sample: "support@smartmushroom.co.ke" },
    ],
    email: {
      enabled: true,
      subject: "Order {{orderReference}} Has Been Cancelled",
      heading: "Order {{orderReference}} Cancelled",
      body: "Hi {{firstName}},\n\nYour SmartMushroom order {{orderReference}} ({{itemsInline}} — {{totalAmount}}) has been cancelled.\n\nIf this was unexpected or you would like to place a fresh order, you can visit our shop anytime or reach us at {{supportEmail}} or 0116900601.",
      ctaLabel: "Return to Shop",
      ctaUrl: "{{shopUrl}}",
      footerNote: "SmartMushroom Kenya · Juja · 0116900601",
    },
    whatsapp: {
      supported: true,
      enabled: true,
      category: "UTILITY",
      metaTemplateName: "",
      metaTemplateLanguage: "en_US",
      hasDocumentHeader: false,
      parameterMapping: ["{{firstName}}", "{{orderReference}}", "{{shopUrl}}"],
      fallbackBody:
        "Hi {{firstName}}, your SmartMushroom order *{{orderReference}}* has been cancelled. If you'd like to reorder or need assistance, visit {{shopUrl}} or reply to this message.",
    },
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "payment_failed",
    name: "Payment Failed / Retry",
    description:
      "Sent when an M-Pesa payment fails or is marked failed so the customer can easily retry checkout.",
    category: "orders",
    triggerLabel: "Automatic when payment status is marked Failed",
    audience: "customer",
    availableVariables: [
      { key: "customerName", label: "Customer Name", sample: "Brian Otieno" },
      { key: "firstName", label: "First Name", sample: "Brian" },
      { key: "orderReference", label: "Order Reference", sample: "SM-10420" },
      { key: "totalAmount", label: "Order Total", sample: "KSh 6,900" },
      {
        key: "itemsInline",
        label: "Items Summary",
        sample: "Fresh Gourmet Button x6, Fresh Punnets x3",
      },
      {
        key: "paymentUrl",
        label: "Retry Payment URL",
        sample: "https://smartmushroom.co.ke/payment?orderId=ord-1002",
      },
      { key: "supportEmail", label: "Support Email", sample: "support@smartmushroom.co.ke" },
    ],
    email: {
      enabled: true,
      subject: "Payment Not Completed — SmartMushroom Order {{orderReference}}",
      heading: "Let's Complete Your Order, {{firstName}}",
      body: "Hi {{firstName}},\n\nIt looks like the M-Pesa payment for your SmartMushroom order {{orderReference}} ({{totalAmount}}) did not go through.\n\nItems reserved: {{itemsInline}}\n\nYou can retry payment securely using the button below. If you already paid via M-Pesa, simply reply with your M-Pesa code or call 0116900601 and we will verify it immediately.",
      ctaLabel: "Retry Payment",
      ctaUrl: "{{paymentUrl}}",
      footerNote: "Need help? Contact us at {{supportEmail}} or 0116900601.",
    },
    whatsapp: {
      supported: true,
      enabled: true,
      category: "UTILITY",
      metaTemplateName: "",
      metaTemplateLanguage: "en_US",
      hasDocumentHeader: false,
      parameterMapping: ["{{firstName}}", "{{orderReference}}", "{{totalAmount}}", "{{paymentUrl}}"],
      fallbackBody:
        "Hi {{firstName}}, your M-Pesa payment for SmartMushroom order *{{orderReference}}* ({{totalAmount}}) was not completed.\n\nYou can retry here: {{paymentUrl}}\nAlready paid? Reply with your M-Pesa code and we'll confirm it right away.",
    },
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "abandoned_cart",
    name: "Abandoned Cart Recovery",
    description:
      "Sent from the Abandoned Carts view to follow up with customers who started checkout without completing payment.",
    category: "lifecycle",
    triggerLabel: "One-click from Abandoned Carts dashboard",
    audience: "customer",
    availableVariables: [
      { key: "customerName", label: "Customer Name", sample: "Brian Otieno" },
      { key: "firstName", label: "First Name", sample: "Brian" },
      { key: "orderReference", label: "Order Reference", sample: "SM-10420" },
      { key: "totalAmount", label: "Cart Value", sample: "KSh 6,900" },
      {
        key: "itemsList",
        label: "Items (Bullet List)",
        sample: "• Fresh Gourmet Button × 6 (KSh 4,800)\n• Fresh Punnets × 3 (KSh 2,100)",
      },
      {
        key: "itemsInline",
        label: "Items (Single Line)",
        sample: "Fresh Gourmet Button x6, Fresh Punnets x3",
      },
      {
        key: "checkoutUrl",
        label: "Complete Payment URL",
        sample: "https://smartmushroom.co.ke/payment?orderId=ord-1002",
      },
      { key: "storeName", label: "Store Name", sample: "SmartMushroom" },
    ],
    email: {
      enabled: true,
      subject: "You left items in your SmartMushroom cart ({{orderReference}})",
      heading: "Still thinking it over, {{firstName}}?",
      body: "Hi {{firstName}},\n\nWe noticed you started an order ({{orderReference}}) with {{storeName}} but haven't completed payment yet.\n\nYour selected items ({{totalAmount}}):\n{{itemsList}}\n\nClick below to finish checkout via M-Pesa, or reply to this email if you have any questions about delivery or pickup at JKUAT.",
      ctaLabel: "Complete Your Order",
      ctaUrl: "{{checkoutUrl}}",
      footerNote: "SmartMushroom Kenya · Juja · 0116900601",
    },
    whatsapp: {
      supported: true,
      enabled: true,
      category: "MARKETING",
      metaTemplateName: "",
      metaTemplateLanguage: "en_US",
      hasDocumentHeader: false,
      parameterMapping: ["{{firstName}}", "{{orderReference}}", "{{itemsInline}}", "{{totalAmount}}", "{{checkoutUrl}}"],
      fallbackBody:
        "Hi {{firstName}}, we noticed you left items in your SmartMushroom cart (*{{orderReference}}* — {{totalAmount}}):\n{{itemsList}}\n\nComplete your order here: {{checkoutUrl}}\nNeed help with M-Pesa or delivery? Reply here anytime!",
    },
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "review_request",
    name: "Post-Pickup Review Request",
    description:
      "Invites customers to share a product review right after their order is collected or delivered.",
    category: "lifecycle",
    triggerLabel: "Automatic when order is marked Picked Up",
    audience: "customer",
    availableVariables: [
      { key: "customerName", label: "Customer Name", sample: "Wanjiku Njoroge" },
      { key: "firstName", label: "First Name", sample: "Wanjiku" },
      { key: "orderReference", label: "Order Reference", sample: "SM-10421" },
      { key: "primaryProductName", label: "Primary Product", sample: "Button Grain Spawn" },
      {
        key: "reviewUrl",
        label: "Product Review URL",
        sample: "https://smartmushroom.co.ke/shop/button-grain-spawn#reviews",
      },
      { key: "storeName", label: "Store Name", sample: "SmartMushroom" },
    ],
    email: {
      enabled: true,
      subject: "How was your {{primaryProductName}}? Share a quick review",
      heading: "We'd love your feedback, {{firstName}}!",
      body: "Hi {{firstName}},\n\nThank you for choosing {{storeName}} (Order {{orderReference}}). We hope your {{primaryProductName}} is working great for you!\n\nWould you take 30 seconds to leave a quick review? Your feedback helps fellow Kenyan farmers and mushroom growers pick the right inputs.",
      ctaLabel: "Leave a Review",
      ctaUrl: "{{reviewUrl}}",
      footerNote: "Thank you for growing with SmartMushroom Kenya.",
    },
    whatsapp: {
      supported: true,
      enabled: false,
      category: "MARKETING",
      metaTemplateName: "",
      metaTemplateLanguage: "en_US",
      hasDocumentHeader: false,
      parameterMapping: ["{{firstName}}", "{{primaryProductName}}", "{{reviewUrl}}"],
      fallbackBody:
        "Hi {{firstName}}, thank you for ordering *{{primaryProductName}}* from SmartMushroom! Could you share a quick 30-second review to help other growers?\n\nReview here: {{reviewUrl}}",
    },
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "contact_auto_reply",
    name: "Contact Form Auto-Reply",
    description:
      "Instant acknowledgement emailed to visitors who submit the website Contact & Inquiry form.",
    category: "engagement",
    triggerLabel: "Automatic on website contact form submission",
    audience: "customer",
    availableVariables: [
      { key: "senderName", label: "Sender Name", sample: "David Kamau" },
      { key: "firstName", label: "First Name", sample: "David" },
      { key: "senderEmail", label: "Sender Email", sample: "david@example.com" },
      { key: "subject", label: "Inquiry Subject", sample: "Bulk spawn pricing for Kiambu farm" },
      { key: "supportEmail", label: "Support Email", sample: "support@smartmushroom.co.ke" },
      { key: "storeName", label: "Store Name", sample: "SmartMushroom" },
    ],
    email: {
      enabled: true,
      subject: "We received your message: {{subject}}",
      heading: "Thanks for reaching out, {{firstName}}!",
      body: "Hi {{senderName}},\n\nWe have received your message regarding \"{{subject}}\" and a member of the {{storeName}} team will get back to you within 1 business day.\n\nFor urgent orders or farm visits at JKUAT / JHUB Africa, you can also call or WhatsApp us on 0116900601.",
      ctaLabel: "Explore Our Shop",
      ctaUrl: "https://smartmushroom.co.ke/shop",
      footerNote: "This is an automated confirmation from {{storeName}} ({{supportEmail}}).",
    },
    whatsapp: emailOnlyWhatsApp(),
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "contact_admin_forward",
    name: "Contact Inquiry Forward (To Support)",
    description:
      "Forwards every website contact form submission straight to your support inbox with Reply-To set to the customer.",
    category: "engagement",
    triggerLabel: "Automatic on website contact form submission",
    audience: "admin",
    availableVariables: [
      { key: "senderName", label: "Sender Name", sample: "David Kamau" },
      { key: "senderEmail", label: "Sender Email", sample: "david@example.com" },
      { key: "subject", label: "Inquiry Subject", sample: "Bulk spawn pricing for Kiambu farm" },
      {
        key: "message",
        label: "Message Content",
        sample: "Hello, I would like a quote for 50kg of oyster mushroom spawn delivered to Thika.",
      },
      { key: "submittedAt", label: "Submitted Time", sample: "16 Dec 2026, 09:20 AM" },
    ],
    email: {
      enabled: true,
      subject: "[Website Inquiry] {{subject}} — {{senderName}}",
      heading: "New Website Contact Inquiry",
      body: "A visitor submitted the SmartMushroom website contact form. Simply hit Reply in your email client to respond directly to {{senderName}} ({{senderEmail}}).\n\nFrom: {{senderName}} <{{senderEmail}}>\nSubject: {{subject}}\nReceived: {{submittedAt}}\n\nMessage:\n{{message}}",
      footerNote: "Reply directly to this email to answer the customer.",
    },
    whatsapp: emailOnlyWhatsApp(),
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "newsletter_welcome",
    name: "Newsletter Welcome Email",
    description:
      "Welcomes new subscribers when they sign up via the website newsletter form.",
    category: "engagement",
    triggerLabel: "Automatic when a visitor subscribes to the newsletter",
    audience: "customer",
    availableVariables: [
      { key: "subscriberEmail", label: "Subscriber Email", sample: "farmer@example.com" },
      { key: "shopUrl", label: "Shop URL", sample: "https://smartmushroom.co.ke/shop" },
      { key: "storeName", label: "Store Name", sample: "SmartMushroom" },
    ],
    email: {
      enabled: true,
      subject: "Welcome to the SmartMushroom Growers Community!",
      heading: "Welcome to {{storeName}}!",
      body: "Hello,\n\nThanks for subscribing to the {{storeName}} newsletter with {{subscriberEmail}}.\n\nYou'll receive seasonal mushroom growing guides, spawn availability updates, IoT grow-room insights, and special offers from our farm at JKUAT / JHUB Africa.",
      ctaLabel: "Browse Spawn & Grow Kits",
      ctaUrl: "{{shopUrl}}",
      footerNote: "SmartMushroom Kenya · Juja, Kiambu County · 0116900601",
    },
    whatsapp: emailOnlyWhatsApp(),
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "admin_invite",
    name: "Admin Team Invitation",
    description:
      "Sent when the primary owner invites a new administrator to the SmartMushroom Admin Console.",
    category: "internal",
    triggerLabel: "Automatic when inviting a team admin in Settings",
    audience: "admin",
    availableVariables: [
      { key: "recipientName", label: "Recipient Name", sample: "Grace Wambui" },
      { key: "recipientEmail", label: "Sign-in Email", sample: "grace@smartmushroom.co.ke" },
      { key: "invitedBy", label: "Invited By", sample: "admin@smartmushroom.co.ke" },
      { key: "temporaryPassword", label: "Temporary Password", sample: "SM-7A4C-91FE!" },
      {
        key: "loginUrl",
        label: "Admin Login URL",
        sample: "https://smartmushroom.co.ke/admin/login",
      },
    ],
    email: {
      enabled: true,
      subject: "You've been invited to the SmartMushroom Admin Console",
      heading: "You've been invited as an administrator",
      body: "Hello {{recipientName}},\n\n{{invitedBy}} has invited you to manage the SmartMushroom store console.\n\nSign-in Email: {{recipientEmail}}\nTemporary Password: {{temporaryPassword}}\n\nSign in below and change your password right away in Settings.",
      ctaLabel: "Open Admin Console",
      ctaUrl: "{{loginUrl}}",
      footerNote: "Keep your temporary password confidential.",
    },
    whatsapp: emailOnlyWhatsApp(),
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "admin_new_order_alert",
    name: "New Paid Order Alert (Internal)",
    description:
      "Internal notification sent to your admin/support email whenever a new order is paid (respects Settings toggle).",
    category: "internal",
    triggerLabel: "Automatic when a customer completes payment",
    audience: "admin",
    availableVariables: [
      { key: "orderReference", label: "Order Reference", sample: "SM-10421" },
      { key: "customerName", label: "Customer Name", sample: "Wanjiku Njoroge" },
      { key: "customerPhone", label: "Customer Phone", sample: "0712345678" },
      { key: "customerEmail", label: "Customer Email", sample: "wanjiku@example.com" },
      { key: "totalPaid", label: "Total Paid", sample: "KSh 12,400" },
      { key: "mpesaCode", label: "M-Pesa Code", sample: "RQG7X4K92M" },
      {
        key: "itemsList",
        label: "Items (Bullet List)",
        sample: "• Button Grain Spawn × 4 (KSh 8,000)\n• Pasteurized Substrate × 2 (KSh 4,400)",
      },
      {
        key: "fulfilmentDetails",
        label: "Pickup / Delivery",
        sample: "Pickup: JHUB Africa, JKUAT Main Campus, Juja",
      },
      {
        key: "adminOrderUrl",
        label: "Admin Order URL",
        sample: "https://smartmushroom.co.ke/admin/orders?order=ord-1001",
      },
    ],
    email: {
      enabled: true,
      subject: "[New Paid Order] {{orderReference}} — {{totalPaid}} ({{customerName}})",
      heading: "New Paid Order Received",
      body: "A new order has been paid and is ready for fulfilment.\n\nOrder: {{orderReference}}\nCustomer: {{customerName}} ({{customerPhone}} · {{customerEmail}})\nM-Pesa Code: {{mpesaCode}}\nTotal Paid: {{totalPaid}}\n{{fulfilmentDetails}}\n\nItems:\n{{itemsList}}",
      ctaLabel: "Open Order in Admin",
      ctaUrl: "{{adminOrderUrl}}",
      footerNote: "SmartMushroom Automated Operations Alert",
    },
    whatsapp: emailOnlyWhatsApp(),
    updatedAt: NOW_DEFAULT,
  },
  {
    id: "admin_low_stock_alert",
    name: "Low Stock Product Alert (Internal)",
    description:
      "Internal alert sent to your admin/support email when a product's stock falls to or below the low-stock threshold.",
    category: "internal",
    triggerLabel: "Automatic when product stock drops below threshold",
    audience: "admin",
    availableVariables: [
      { key: "productName", label: "Product Name", sample: "Smart Pumice Grow Kit" },
      { key: "productSku", label: "SKU", sample: "SM-001" },
      { key: "currentStock", label: "Current Stock", sample: "4" },
      { key: "threshold", label: "Low-Stock Threshold", sample: "10" },
      {
        key: "adminProductUrl",
        label: "Admin Product URL",
        sample: "https://smartmushroom.co.ke/admin/products?product=smart-pumice-grow-kit",
      },
    ],
    email: {
      enabled: true,
      subject: "[Low Stock Alert] {{productName}} ({{currentStock}} left)",
      heading: "Low Inventory Alert",
      body: "Inventory for {{productName}} ({{productSku}}) has fallen to {{currentStock}} unit(s), which is at or below your alert threshold of {{threshold}}.\n\nPlease restock or update inventory in the admin console to avoid overselling.",
      ctaLabel: "Manage Product Stock",
      ctaUrl: "{{adminProductUrl}}",
      footerNote: "You can adjust your low-stock threshold in Admin Settings.",
    },
    whatsapp: emailOnlyWhatsApp(),
    updatedAt: NOW_DEFAULT,
  },
];

export function getDefaultTemplate(
  id: OutgoingTemplateId,
): OutgoingMessageTemplate {
  const found = DEFAULT_OUTGOING_TEMPLATES.find((t) => t.id === id);
  if (!found) {
    throw new Error(`Unknown outgoing message template: ${id}`);
  }
  return structuredClone(found);
}

export function mergeTemplatesWithDefaults(
  stored?: OutgoingMessageTemplate[],
): OutgoingMessageTemplate[] {
  const byId = new Map((stored ?? []).map((t) => [t.id, t]));
  return DEFAULT_OUTGOING_TEMPLATES.map((def) => {
    const saved = byId.get(def.id);
    if (!saved) return structuredClone(def);
    return {
      ...structuredClone(def),
      email: {
        ...def.email,
        ...saved.email,
      },
      whatsapp: {
        ...def.whatsapp,
        ...saved.whatsapp,
        supported: def.whatsapp.supported,
        parameterMapping: Array.isArray(saved.whatsapp?.parameterMapping)
          ? saved.whatsapp.parameterMapping
          : [...def.whatsapp.parameterMapping],
      },
      updatedAt: saved.updatedAt || def.updatedAt,
    };
  });
}

export function renderTemplateString(
  template: string,
  variables: Record<string, string | number | undefined | null>,
): string {
  if (!template) return "";
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => {
    const value = variables[key];
    if (value === undefined || value === null) return match;
    return String(value);
  });
}

export function buildSampleVariables(
  template: OutgoingMessageTemplate,
): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const spec of template.availableVariables) {
    vars[spec.key] = spec.sample;
  }
  return vars;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatBodyToHtml(body: string): string {
  return body
    .split(/\n{2,}/)
    .map((paragraph) => {
      const safe = escapeHtml(paragraph.trim()).replace(/\n/g, "<br/>");
      return `<p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:#2e332e;">${safe}</p>`;
    })
    .join("");
}

const TEMPLATE_BADGES: Record<
  OutgoingTemplateId,
  { badge: string; referenceExpr?: string }
> = {
  order_confirmation: { badge: "Order Confirmed", referenceExpr: "ORDER #{{orderReference}}" },
  order_picked_up: { badge: "Order Collected", referenceExpr: "ORDER #{{orderReference}}" },
  order_cancelled: { badge: "Order Cancelled", referenceExpr: "ORDER #{{orderReference}}" },
  payment_failed: { badge: "Payment Pending", referenceExpr: "ORDER #{{orderReference}}" },
  abandoned_cart: { badge: "Cart Reminder", referenceExpr: "ORDER #{{orderReference}}" },
  review_request: { badge: "Feedback Request", referenceExpr: "ORDER #{{orderReference}}" },
  contact_auto_reply: { badge: "Message Received" },
  contact_admin_forward: { badge: "New Website Inquiry" },
  newsletter_welcome: { badge: "Welcome" },
  admin_invite: { badge: "Admin Invitation" },
  admin_new_order_alert: { badge: "New Paid Order", referenceExpr: "ORDER #{{orderReference}}" },
  admin_low_stock_alert: { badge: "Low Stock Alert", referenceExpr: "SKU {{productSku}}" },
};

export function getTemplateEmailMeta(id: OutgoingTemplateId) {
  return TEMPLATE_BADGES[id] ?? { badge: "SmartMushroom" };
}

export function buildBrandedEmailHtml(params: {
  eyebrow?: string;
  badge?: string;
  referenceLabel?: string;
  logoUrl?: string;
  heading: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
  extraHtml?: string;
}): string {
  const badge = params.badge?.trim() || params.eyebrow?.trim() || "SmartMushroom";
  const referenceHtml = params.referenceLabel?.trim()
    ? `<td style="text-align:right;vertical-align:middle;">
         <span style="display:inline-block;border:1px solid #d7cfc9;background:#fffdfb;border-radius:999px;padding:5px 12px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#424842;font-family:monospace;">
           ${escapeHtml(params.referenceLabel.trim())}
         </span>
       </td>`
    : "";

  const logoBlock = params.logoUrl
    ? `<div style="width:60px;height:60px;margin:0 auto 14px;background:#ffffff;border-radius:14px;padding:8px;box-sizing:border-box;box-shadow:0 4px 14px rgba(0,0,0,0.18);">
         <img src="${escapeHtml(params.logoUrl)}" alt="SmartMushroom" style="width:44px;height:44px;object-fit:contain;display:block;margin:0 auto;" />
       </div>`
    : "";

  const ctaHtml =
    params.ctaLabel && params.ctaUrl
      ? `<div style="margin:26px 0 8px;">
           <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background:#052d16;color:#ffffff;padding:12px 26px;border-radius:10px;text-decoration:none;font-size:14px;font-weight:600;letter-spacing:0.01em;">
             ${escapeHtml(params.ctaLabel)}
           </a>
         </div>`
      : "";

  const footerNote =
    params.footerNote?.trim() ||
    "SmartMushroom Kenya · Juja, Kiambu County · 0116900601";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.heading)}</title>
</head>
<body style="margin:0;padding:28px 16px;background-color:#f6efea;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#231916;">
  <div style="max-width:580px;margin:0 auto;background-color:#fffdfb;border-radius:16px;border:1px solid #e2d8d1;overflow:hidden;box-shadow:0 12px 32px rgba(5,45,22,0.08);">
    <!-- Flagship Forest Green Brand Banner -->
    <div style="background:#052d16;padding:34px 28px 30px;text-align:center;">
      ${logoBlock}
      <p style="margin:0;font-size:18px;font-weight:700;letter-spacing:0.24em;text-transform:uppercase;color:#ffffff;">
        SMARTMUSHROOM
      </p>
      <p style="margin:6px 0 0;font-size:10px;font-weight:600;letter-spacing:0.22em;text-transform:uppercase;color:#b8d4c2;">
        PRECISION MUSHROOM FARMING &middot; KENYA
      </p>
    </div>

    <!-- Main Email Card Body -->
    <div style="padding:28px 32px 30px;">
      <div style="border:1px solid #ece3dc;border-radius:14px;padding:24px 24px 22px;background:#fffdfb;">
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
          <tr>
            <td style="vertical-align:middle;">
              <span style="display:inline-block;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#052d16;">
                ${escapeHtml(badge)}
              </span>
            </td>
            ${referenceHtml}
          </tr>
        </table>

        <h1 style="margin:0 0 16px;font-size:24px;font-weight:700;line-height:1.25;letter-spacing:-0.01em;color:#052d16;">
          ${escapeHtml(params.heading)}
        </h1>

        ${formatBodyToHtml(params.body)}
        ${ctaHtml}
        ${params.extraHtml ?? ""}
      </div>
    </div>

    <!-- Footer Strip -->
    <div style="background:#faf4f0;border-top:1px solid #ece3dc;padding:18px 32px;text-align:center;font-size:12px;line-height:1.5;color:#6f756e;">
      ${escapeHtml(footerNote)}
    </div>
  </div>
</body>
</html>`;
}

export function buildOrderReceiptSummaryHtml(params: {
  items: Array<{ name: string; quantity: number; lineTotalFormatted: string }>;
  totalFormatted: string;
  paymentLabel?: string;
}): string {
  const rows = params.items
    .map(
      (item) => `<tr>
        <td style="padding:7px 0;color:#424842;">${escapeHtml(item.name)} &times; ${item.quantity}</td>
        <td style="padding:7px 0;text-align:right;font-weight:600;color:#052d16;white-space:nowrap;">${escapeHtml(item.lineTotalFormatted)}</td>
      </tr>`,
    )
    .join("");

  return `<div style="margin-top:22px;border-top:1px dashed #d7cfc9;padding-top:16px;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      ${rows}
      <tr>
        <td style="padding:10px 0 0;border-top:1px solid #e2d8d1;font-weight:700;color:#052d16;">Total Paid (${escapeHtml(params.paymentLabel || "M-Pesa")})</td>
        <td style="padding:10px 0 0;border-top:1px solid #e2d8d1;text-align:right;font-weight:800;font-size:15px;color:#052d16;white-space:nowrap;">${escapeHtml(params.totalFormatted)}</td>
      </tr>
    </table>
    <p style="margin:12px 0 0;font-size:11px;color:#6f756e;">Official SmartMushroom PDF receipt attached automatically.</p>
  </div>`;
}

/**
 * Builds the exact HTML rendered in both live email dispatches and the Admin Preview Modal.
 */
export function buildTemplateEmailHtml(params: {
  template: OutgoingMessageTemplate;
  variables: Record<string, string | number | undefined | null>;
  logoUrl?: string;
  extraHtml?: string;
}): string {
  const { template, variables, logoUrl, extraHtml } = params;
  const meta = getTemplateEmailMeta(template.id);
  const heading = renderTemplateString(template.email.heading, variables);
  const body = renderTemplateString(template.email.body, variables);
  const ctaLabel = template.email.ctaLabel
    ? renderTemplateString(template.email.ctaLabel, variables)
    : undefined;
  const ctaUrl = template.email.ctaUrl
    ? renderTemplateString(template.email.ctaUrl, variables)
    : undefined;
  const footerNote = template.email.footerNote
    ? renderTemplateString(template.email.footerNote, variables)
    : undefined;
  const referenceLabel = meta.referenceExpr
    ? renderTemplateString(meta.referenceExpr, variables)
    : undefined;

  return buildBrandedEmailHtml({
    badge: meta.badge,
    referenceLabel,
    logoUrl,
    heading,
    body,
    ctaLabel,
    ctaUrl,
    footerNote,
    extraHtml,
  });
}

/**
 * Converts our named-variable WhatsApp fallback body into Meta's numbered
 * placeholder syntax (`{{1}}`, `{{2}}`, ...) using `parameterMapping` so an
 * admin can copy-paste it directly into Meta WhatsApp Manager.
 */
export function buildMetaManagerCopy(wa: OutgoingWhatsAppTemplateConfig): string {
  let output = wa.fallbackBody;
  wa.parameterMapping.forEach((mappingExpr, index) => {
    const token = `{{${index + 1}}}`;
    const trimmed = mappingExpr.trim();
    if (trimmed && output.includes(trimmed)) {
      output = output.split(trimmed).join(token);
    }
  });
  return output;
}

export function resolveWhatsAppParameters(
  wa: OutgoingWhatsAppTemplateConfig,
  variables: Record<string, string | number | undefined | null>,
): string[] {
  return wa.parameterMapping
    .map((expr) => renderTemplateString(expr, variables).trim())
    .filter((value) => value.length > 0);
}
