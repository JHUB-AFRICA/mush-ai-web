import { fail, handleError, isEmail, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { getAdminSession } from "@/lib/admin/auth";
import { mutateStore, readStore } from "@/lib/admin/store";
import type { AdminNewsletterCampaign } from "@/lib/admin/types";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set([".html", ".htm", ".md", ".txt", ".pdf"]);

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripScriptTags(html: string): string {
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
}

function formatTextToHtmlBlocks(raw: string): string {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const blocks: string[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push(
        `<ul style="margin:12px 0 16px;padding-left:20px;color:#2e332e;font-size:15px;line-height:1.65;">${listItems.join("")}</ul>`,
      );
      listItems = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    if (line.startsWith("## ")) {
      flushList();
      blocks.push(
        `<h2 style="margin:22px 0 10px;font-size:18px;font-weight:700;color:#052d16;">${escapeHtml(line.slice(3).trim())}</h2>`,
      );
      continue;
    }

    if (line.startsWith("# ")) {
      flushList();
      blocks.push(
        `<h1 style="margin:22px 0 12px;font-size:22px;font-weight:700;color:#052d16;">${escapeHtml(line.slice(2).trim())}</h1>`,
      );
      continue;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(
        `<li style="margin:4px 0;">${escapeHtml(line.slice(2).trim())}</li>`,
      );
      continue;
    }

    flushList();
    blocks.push(
      `<p style="margin:0 0 14px;font-size:15px;line-height:1.68;color:#2e332e;">${escapeHtml(line)}</p>`,
    );
  }

  flushList();
  return blocks.join("\n");
}

function buildBrandedNewsletterHtml(params: {
  storeName: string;
  supportEmail: string;
  subject: string;
  previewText?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  attachedPdfName?: string;
}): string {
  const preheader = params.previewText
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(params.previewText)}</div>`
    : "";

  const ctaSection =
    params.ctaLabel && params.ctaUrl
      ? `<div style="margin:26px 0 10px;">
          <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background:#052d16;color:#ffffff;padding:12px 24px;border-radius:12px;text-decoration:none;font-size:14px;font-weight:600;">
            ${escapeHtml(params.ctaLabel)}
          </a>
        </div>`
      : "";

  const attachmentNote = params.attachedPdfName
    ? `<div style="margin:20px 0 6px;padding:14px 16px;border-radius:12px;background:#f4f0eb;border:1px solid #dfd7d0;font-size:13px;color:#3d443d;">
        <strong style="color:#052d16;">Attached newsletter edition:</strong> ${escapeHtml(params.attachedPdfName)}
      </div>`
    : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(params.subject)}</title>
  </head>
  <body style="margin:0;padding:24px 12px;background:#faf5f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#231916;">
    ${preheader}
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e7ded7;border-radius:18px;overflow:hidden;">
      <div style="background:#052d16;padding:26px 28px;color:#ffffff;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#bce0c5;">
          ${escapeHtml(params.storeName)} Newsletter
        </p>
        <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:700;color:#ffffff;">
          ${escapeHtml(params.subject)}
        </h1>
      </div>
      <div style="padding:28px;">
        ${params.bodyHtml}
        ${attachmentNote}
        ${ctaSection}
      </div>
      <div style="padding:18px 28px;background:#f8f3ee;border-top:1px solid #ece4dd;font-size:12px;line-height:1.6;color:#6c6a66;">
        <p style="margin:0;">
          You received this newsletter because you subscribed to updates from <strong>${escapeHtml(params.storeName)}</strong>.
        </p>
        <p style="margin:4px 0 0;">
          Questions or want to unsubscribe? Reply to <a href="mailto:${escapeHtml(params.supportEmail)}" style="color:#052d16;">${escapeHtml(params.supportEmail)}</a>.
        </p>
      </div>
    </div>
  </body>
</html>`;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const session = await getAdminSession();
    const formData = await request.formData();

    const draftId = String(formData.get("draftId") ?? "").trim();
    const mode = String(formData.get("mode") ?? "compose").trim();
    const subject = String(formData.get("subject") ?? "").trim();
    const previewText = String(formData.get("previewText") ?? "").trim();
    const bodyText = String(formData.get("body") ?? "").trim();
    const ctaLabel = String(formData.get("ctaLabel") ?? "").trim();
    const ctaUrl = String(formData.get("ctaUrl") ?? "").trim();
    const audienceRaw = String(formData.get("audience") ?? "active").trim();
    const audience: "active" | "selected" | "test" =
      audienceRaw === "selected" || audienceRaw === "test"
        ? audienceRaw
        : "active";
    const testEmail = String(formData.get("testEmail") ?? "").trim().toLowerCase();
    const recipientIdsRaw = String(formData.get("recipientIds") ?? "").trim();
    const existingHtmlContent = String(formData.get("existingHtmlContent") ?? "").trim();
    const existingFileName = String(formData.get("existingFileName") ?? "").trim();
    const uploadedEntry = formData.get("file");
    const uploadedFile =
      uploadedEntry instanceof File && uploadedEntry.size > 0
        ? uploadedEntry
        : null;

    if (!subject) {
      return fail("Please enter a newsletter subject line.");
    }

    if (ctaUrl && !/^https?:\/\//i.test(ctaUrl) && !ctaUrl.startsWith("/")) {
      return fail("Call-to-action link must start with https://, http://, or /.");
    }

    if (audience === "test") {
      if (!testEmail || !isEmail(testEmail)) {
        return fail("Please enter a valid test email address.");
      }
    }

    const store = await readStore();
    let recipients: string[] = [];
    let selectedRecipientIds: string[] = [];

    if (audience === "test") {
      recipients = [testEmail];
    } else if (audience === "selected") {
      let parsedIds: string[] = [];
      try {
        const parsed = JSON.parse(recipientIdsRaw);
        if (Array.isArray(parsed)) {
          parsedIds = parsed.filter((id): id is string => typeof id === "string");
        }
      } catch {
        parsedIds = [];
      }

      if (parsedIds.length === 0) {
        return fail("Please select at least one subscriber to send this newsletter to.");
      }

      selectedRecipientIds = parsedIds;
      const selectedSet = new Set(parsedIds);
      recipients = Array.from(
        new Set(
          store.subscribers
            .filter((entry) => selectedSet.has(entry.id))
            .map((entry) => entry.email),
        ),
      );

      if (recipients.length === 0) {
        return fail("None of the selected subscribers were found.");
      }
    } else {
      recipients = store.subscribers
        .filter((entry) => entry.status === "active")
        .map((entry) => entry.email);

      if (recipients.length === 0) {
        return fail("There are no active subscribers to send this newsletter to.");
      }
    }

    let html = "";
    let plainText = bodyText;
    let storedHtmlContent: string | undefined;
    let attachment: { filename: string; content: string } | null = null;
    let source: "composed" | "uploaded" = "composed";
    let uploadedFileName: string | undefined;

    if (mode === "upload") {
      if (!uploadedFile && existingHtmlContent) {
        source = "uploaded";
        uploadedFileName = existingFileName || "uploaded-newsletter.html";
        html = stripScriptTags(existingHtmlContent);
        storedHtmlContent = html;
        plainText =
          bodyText ||
          html
            .replace(/<style[\s\S]*?<\/style>/gi, " ")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim() ||
          subject;
      } else if (!uploadedFile) {
        return fail(
          "Please upload a newsletter file (.html, .md, .txt, or .pdf).",
        );
      } else {
        if (uploadedFile.size > MAX_UPLOAD_BYTES) {
          return fail("Uploaded newsletter file must be 10 MB or smaller.");
        }

        const ext = getFileExtension(uploadedFile.name);
        if (!ALLOWED_EXTENSIONS.has(ext)) {
          return fail(
            "Unsupported file type. Upload an HTML (.html), Markdown (.md), Text (.txt), or PDF (.pdf) file.",
          );
        }

        source = "uploaded";
        uploadedFileName = uploadedFile.name;

        if (ext === ".html" || ext === ".htm") {
          const rawHtml = await uploadedFile.text();
          if (!rawHtml.trim()) {
            return fail("The uploaded HTML file is empty.");
          }
          html = stripScriptTags(rawHtml);
          storedHtmlContent = html;
          plainText =
            bodyText ||
            rawHtml
              .replace(/<style[\s\S]*?<\/style>/gi, " ")
              .replace(/<[^>]+>/g, " ")
              .replace(/\s+/g, " ")
              .trim() ||
            subject;
        } else if (ext === ".md" || ext === ".txt") {
          const rawText = (await uploadedFile.text()).trim();
          if (!rawText) {
            return fail("The uploaded document is empty.");
          }
          plainText = rawText;
          html = buildBrandedNewsletterHtml({
            storeName: store.settings.storeName,
            supportEmail: store.settings.supportEmail,
            subject,
            previewText: previewText || undefined,
            bodyHtml: formatTextToHtmlBlocks(rawText),
            ctaLabel: ctaLabel || undefined,
            ctaUrl: ctaUrl || undefined,
          });
        } else if (ext === ".pdf") {
          const bytes = Buffer.from(await uploadedFile.arrayBuffer());
          attachment = {
            filename: uploadedFile.name,
            content: bytes.toString("base64"),
          };
          const coverMessage =
            bodyText ||
            `Hello,\n\nPlease find our latest ${store.settings.storeName} newsletter attached as a PDF (${uploadedFile.name}).\n\nThank you for staying connected with us!`;
          plainText = coverMessage;
          html = buildBrandedNewsletterHtml({
            storeName: store.settings.storeName,
            supportEmail: store.settings.supportEmail,
            subject,
            previewText: previewText || undefined,
            bodyHtml: formatTextToHtmlBlocks(coverMessage),
            ctaLabel: ctaLabel || undefined,
            ctaUrl: ctaUrl || undefined,
            attachedPdfName: uploadedFile.name,
          });
        }
      }
    } else {
      if (!bodyText) {
        return fail("Please write your newsletter content before sending.");
      }

      // Optional PDF attachment even when composing directly
      if (uploadedFile) {
        if (uploadedFile.size > MAX_UPLOAD_BYTES) {
          return fail("Attached file must be 10 MB or smaller.");
        }
        const ext = getFileExtension(uploadedFile.name);
        if (ext !== ".pdf") {
          return fail("Optional attachments in Compose mode must be PDF files.");
        }
        const bytes = Buffer.from(await uploadedFile.arrayBuffer());
        attachment = {
          filename: uploadedFile.name,
          content: bytes.toString("base64"),
        };
        uploadedFileName = uploadedFile.name;
      }

      html = buildBrandedNewsletterHtml({
        storeName: store.settings.storeName,
        supportEmail: store.settings.supportEmail,
        subject,
        previewText: previewText || undefined,
        bodyHtml: formatTextToHtmlBlocks(bodyText),
        ctaLabel: ctaLabel || undefined,
        ctaUrl: ctaUrl || undefined,
        attachedPdfName: attachment?.filename,
      });
    }

    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from =
      process.env.RESEND_FROM_EMAIL?.trim() ||
      process.env.EMAIL_FROM?.trim() ||
      `${store.settings.storeName} <orders@smartmushroom.co.ke>`;

    let deliveredCount = 0;
    let failedCount = 0;
    let emailSkipped = false;
    let lastProviderError: string | undefined;

    if (!apiKey) {
      emailSkipped = true;
      console.info(
        `[Newsletter] RESEND_API_KEY not configured. Logged campaign "${subject}" for ${recipients.length} recipient(s).`,
      );
    } else {
      const CONCURRENCY = 5;
      for (let i = 0; i < recipients.length; i += CONCURRENCY) {
        const batch = recipients.slice(i, i + CONCURRENCY);
        const results = await Promise.all(
          batch.map(async (recipient) => {
            try {
              const payload: Record<string, unknown> = {
                from,
                to: [recipient],
                reply_to: store.settings.supportEmail,
                subject,
                html,
                text: plainText,
              };
              if (attachment) {
                payload.attachments = [attachment];
              }

              const res = await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify(payload),
              });

              if (!res.ok) {
                const errBody = (await res.json().catch(() => null)) as {
                  message?: string;
                } | null;
                lastProviderError =
                  errBody?.message || `Email provider returned HTTP ${res.status}`;
                return false;
              }
              return true;
            } catch (err) {
              lastProviderError =
                err instanceof Error ? err.message : "Network error sending email";
              return false;
            }
          }),
        );

        for (const success of results) {
          if (success) deliveredCount += 1;
          else failedCount += 1;
        }
      }

      if (deliveredCount === 0 && failedCount > 0) {
        return fail(
          lastProviderError
            ? `Newsletter could not be delivered: ${lastProviderError}`
            : "Newsletter could not be delivered by the email provider.",
          502,
        );
      }
    }

    const campaign: AdminNewsletterCampaign = {
      id: `nl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      status: "sent",
      subject,
      previewText: previewText || undefined,
      body: plainText || undefined,
      htmlContent: storedHtmlContent,
      ctaLabel: ctaLabel || undefined,
      ctaUrl: ctaUrl || undefined,
      audience,
      selectedRecipientIds:
        audience === "selected" ? selectedRecipientIds : undefined,
      source,
      fileName: uploadedFileName,
      recipientCount: recipients.length,
      deliveredCount,
      failedCount,
      deliveryMode:
        audience === "test"
          ? "test"
          : emailSkipped
            ? "logged"
            : "live",
      sentBy: session?.email ?? store.admin.email,
      sentAt: new Date().toISOString(),
    };

    await mutateStore((draft) => {
      let existing = draft.newsletters ?? [];
      if (draftId && audience !== "test") {
        existing = existing.filter((item) => item.id !== draftId);
      }
      draft.newsletters = [campaign, ...existing].slice(0, 60);
    });

    return ok(
      {
        campaign,
        deliveredCount,
        failedCount,
        emailSkipped,
      },
      201,
    );
  } catch (error) {
    return handleError(error);
  }
}
