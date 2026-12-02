import { formatKsh } from "@/lib/format";
import type { AdminOrder } from "@/lib/admin/types";
import { generateReceiptPdf } from "./receipt-pdf";

export interface EmailDispatchResult {
  sent: boolean;
  skipped?: boolean;
  id?: string;
  error?: string;
}

export function formatEastAfricaDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-KE", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Nairobi",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generates a standalone, printable HTML receipt used for both:
 * - Downloadable receipt file (`/api/orders/[id]/receipt?download=1`)
 * - Customer confirmation email body
 */
export function buildReceiptHtml(
  order: AdminOrder,
  options: { receiptUrl: string; downloadUrl: string },
): string {
  const txCode =
    order.mpesaReceiptNumber ||
    order.paymentReference ||
    order.checkoutRequestId ||
    "Pending confirmation";
  const paidTime = formatEastAfricaDateTime(order.paidAt || order.updatedAt || order.createdAt);
  const fulfilmentLabel =
    order.pickupOption === "jkuat"
      ? "JKUAT Main Campus — Juja Innovation Farm (Pickup)"
      : `${order.address}${order.town ? `, ${order.town}` : ""}${order.county ? `, ${order.county}` : ""}`;

  const itemRows = order.items
    .map(
      (item) => `
        <tr>
          <td style="padding:12px 0;border-bottom:1px solid #ede2dc;color:#231916;font-size:14px;font-weight:600;">
            ${escapeHtml(item.name)}
          </td>
          <td style="padding:12px 8px;border-bottom:1px solid #ede2dc;color:#424842;font-size:14px;text-align:center;">
            ${item.quantity}
          </td>
          <td style="padding:12px 8px;border-bottom:1px solid #ede2dc;color:#424842;font-size:14px;text-align:right;white-space:nowrap;">
            ${escapeHtml(formatKsh(item.unitPrice))}
          </td>
          <td style="padding:12px 0;border-bottom:1px solid #ede2dc;color:#052d16;font-size:14px;font-weight:700;text-align:right;white-space:nowrap;">
            ${escapeHtml(formatKsh(item.lineTotal))}
          </td>
        </tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SmartMushroom Receipt — ${escapeHtml(order.reference)}</title>
</head>
<body style="margin:0;padding:28px 16px;background-color:#fff8f6;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#231916;">
  <div style="max-width:620px;margin:0 auto;background-color:#fffdfb;background-image:url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='16' fill='none' stroke='%23052d16' stroke-opacity='0.045' stroke-width='1'/%3E%3Ccircle cx='32' cy='32' r='4' fill='%23052d16' fill-opacity='0.04'/%3E%3C/svg%3E&quot;);border-radius:16px;border:1px solid #d7cfc9;overflow:hidden;">
    <div style="height:6px;background:#052d16;"></div>

    <div style="padding:32px 36px;">
      <table style="width:100%;border-collapse:collapse;border-bottom:2px solid rgba(5,45,22,0.16);padding-bottom:20px;">
        <tr>
          <td style="vertical-align:top;padding-bottom:20px;">
            <h1 style="margin:0;font-size:20px;font-weight:700;color:#052d16;letter-spacing:-0.01em;">
              SmartMushroom Ltd.
            </h1>
            <p style="margin:4px 0 0;font-size:12px;line-height:1.6;color:#555b55;">
              Juja, Kiambu County, Kenya<br/>
              0116900601 &middot; smartmushroom@jhubafrica.com
            </p>
          </td>
          <td style="vertical-align:top;text-align:right;padding-bottom:20px;">
            <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#727971;">
              Payment Receipt
            </p>
            <p style="margin:4px 0 8px;font-size:16px;font-weight:700;font-family:monospace;color:#231916;">
              ${escapeHtml(order.reference)}
            </p>
            <span style="display:inline-block;border:2px solid #052d16;border-radius:6px;padding:2px 10px;font-size:10px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:#052d16;">
              ${order.status === "paid" ? "PAID" : escapeHtml(order.status.toUpperCase())}
            </span>
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;border-bottom:1px dashed #c8c0ba;margin-top:20px;">
        <tr>
          <td style="vertical-align:top;padding-bottom:20px;width:54%;">
            <p style="margin:0 0 6px;font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#727971;">
              Received From
            </p>
            <p style="margin:0;font-size:15px;font-weight:600;color:#231916;">
              ${escapeHtml(order.customerName)}
            </p>
            <p style="margin:3px 0 0;font-size:12px;color:#555b55;">
              ${escapeHtml(order.phone)}${order.email ? ` &middot; ${escapeHtml(order.email)}` : ""}
            </p>
            <p style="margin:8px 0 0;font-size:12px;line-height:1.5;color:#555b55;">
              <strong style="color:#231916;">${order.pickupOption === "jkuat" ? "Pickup:" : "Delivery:"}</strong>
              ${escapeHtml(fulfilmentLabel)}
            </p>
          </td>
          <td style="vertical-align:top;padding-bottom:20px;text-align:right;font-size:12px;">
            <p style="margin:0 0 6px;"><span style="color:#727971;">M-Pesa Code:</span> <strong style="font-family:monospace;color:#052d16;font-size:13px;">${escapeHtml(txCode)}</strong></p>
            <p style="margin:0 0 6px;"><span style="color:#727971;">Date &amp; Time:</span> <strong style="color:#231916;">${escapeHtml(paidTime)}</strong></p>
            <p style="margin:0;"><span style="color:#727971;">Method:</span> <strong style="color:#231916;">M-Pesa</strong></p>
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;margin-top:22px;">
        <thead>
          <tr>
            <th style="padding:8px 0;border-bottom:1px solid #d7cfc9;font-size:10px;text-transform:uppercase;letter-spacing:0.12em;color:#727971;text-align:left;">Item</th>
            <th style="padding:8px 8px;border-bottom:1px solid #d7cfc9;font-size:10px;text-transform:uppercase;letter-spacing:0.12em;color:#727971;text-align:center;">Qty</th>
            <th style="padding:8px 8px;border-bottom:1px solid #d7cfc9;font-size:10px;text-transform:uppercase;letter-spacing:0.12em;color:#727971;text-align:right;">Rate</th>
            <th style="padding:8px 0;border-bottom:1px solid #d7cfc9;font-size:10px;text-transform:uppercase;letter-spacing:0.12em;color:#727971;text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>

      <table style="width:100%;border-collapse:collapse;margin-top:20px;border-top:1px dashed #c8c0ba;">
        <tr>
          <td style="padding:14px 0 4px;font-size:13px;color:#727971;text-align:right;">Subtotal</td>
          <td style="padding:14px 0 4px;font-size:14px;font-weight:600;color:#231916;text-align:right;width:140px;">
            ${escapeHtml(formatKsh(order.subtotal))}
          </td>
        </tr>
        <tr>
          <td style="padding:10px 0 0;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#052d16;text-align:right;border-top:2px solid #052d16;">Total Paid</td>
          <td style="padding:10px 0 0;font-size:20px;font-weight:800;color:#052d16;text-align:right;border-top:2px solid #052d16;">
            ${escapeHtml(formatKsh(order.total))}
          </td>
        </tr>
      </table>

      <div style="margin-top:28px;padding-top:18px;border-top:1px solid #e8dfd9;font-size:12px;color:#727971;text-align:center;">
        <a href="${escapeHtml(options.receiptUrl)}" style="color:#052d16;font-weight:600;text-decoration:underline;margin-right:16px;">View Online Receipt</a>
        <a href="${escapeHtml(options.downloadUrl)}" style="color:#052d16;font-weight:600;text-decoration:underline;">Download Receipt</a>
        <p style="margin:12px 0 0;font-size:11px;color:#8a9089;">
          Thank you for ordering from SmartMushroom Kenya &middot; JKUAT &amp; JHUB Africa
        </p>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export async function sendOrderReceiptEmail(
  order: AdminOrder,
  options: { receiptUrl: string; downloadUrl: string },
): Promise<EmailDispatchResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() ||
    "SmartMushroom <orders@smartmushroom.co.ke>";

  if (!order.email) {
    return { sent: false, error: "Order has no customer email address" };
  }

  const html = buildReceiptHtml(order, options);
  const txCode =
    order.mpesaReceiptNumber || order.paymentReference || "Confirmed";
  const text = [
    `Hello ${order.customerName},`,
    ``,
    `Thank you for your SmartMushroom order! Your M-Pesa payment has been confirmed.`,
    `Order Number: ${order.reference}`,
    `M-Pesa Code: ${txCode}`,
    `Time of Payment: ${formatEastAfricaDateTime(order.paidAt || order.updatedAt || order.createdAt)}`,
    `Total Paid: ${formatKsh(order.total)}`,
    ``,
    `Items:`,
    ...order.items.map(
      (i) => `- ${i.name} x${i.quantity} (${formatKsh(i.lineTotal)})`,
    ),
    ``,
    `View your receipt: ${options.receiptUrl}`,
    `Download your receipt: ${options.downloadUrl}`,
    ``,
    `SmartMushroom Kenya · Juja · 0116900601`,
  ].join("\n");

  if (!apiKey) {
    console.info(
      `[Receipt Email] RESEND_API_KEY not configured. Would send receipt email for ${order.reference} to ${order.email}.`,
    );
    return { sent: false, skipped: true };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  let pdfAttachment: { filename: string; content: string } | null = null;
  try {
    const pdfBytes = await generateReceiptPdf(order);
    const safeRef = order.reference.replace(/[^a-zA-Z0-9-_]/g, "");
    pdfAttachment = {
      filename: `SmartMushroom-Receipt-${safeRef || order.id}.pdf`,
      content: Buffer.from(pdfBytes).toString("base64"),
    };
  } catch (pdfErr) {
    console.warn("[Receipt Email] Could not generate PDF attachment:", (pdfErr as Error)?.message);
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [order.email],
        subject: `SmartMushroom Receipt — Order ${order.reference}`,
        html,
        text,
        ...(pdfAttachment ? { attachments: [pdfAttachment] } : {}),
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    const data = (await res.json().catch(() => null)) as {
      id?: string;
      message?: string;
    } | null;

    if (!res.ok) {
      return {
        sent: false,
        error: data?.message || `Email provider returned HTTP ${res.status}`,
      };
    }

    return { sent: true, id: data?.id };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Failed to dispatch email",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
