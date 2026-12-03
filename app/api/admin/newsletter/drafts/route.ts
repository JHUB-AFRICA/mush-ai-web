import { fail, handleError, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { getAdminSession } from "@/lib/admin/auth";
import { mutateStore, readStore } from "@/lib/admin/store";
import type { AdminNewsletterCampaign } from "@/lib/admin/types";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([".html", ".htm", ".md", ".txt", ".pdf"]);

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

function stripScriptTags(html: string): string {
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
}

/**
 * POST /api/admin/newsletter/drafts — Create or update a newsletter draft.
 */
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
    const recipientIdsRaw = String(formData.get("recipientIds") ?? "").trim();
    const existingHtmlContent = String(formData.get("existingHtmlContent") ?? "").trim();
    const existingFileName = String(formData.get("existingFileName") ?? "").trim();

    const uploadedEntry = formData.get("file");
    const uploadedFile =
      uploadedEntry instanceof File && uploadedEntry.size > 0
        ? uploadedEntry
        : null;

    if (!subject && !bodyText && !uploadedFile && !existingHtmlContent) {
      return fail("Add a subject, content, or file before saving a draft.");
    }

    if (ctaUrl && !/^https?:\/\//i.test(ctaUrl) && !ctaUrl.startsWith("/")) {
      return fail("Call-to-action link must start with https://, http://, or /.");
    }

    let selectedRecipientIds: string[] = [];
    if (recipientIdsRaw) {
      try {
        const parsed = JSON.parse(recipientIdsRaw);
        if (Array.isArray(parsed)) {
          selectedRecipientIds = parsed.filter(
            (id): id is string => typeof id === "string",
          );
        }
      } catch {
        selectedRecipientIds = [];
      }
    }

    let source: "composed" | "uploaded" =
      mode === "upload" ? "uploaded" : "composed";
    let fileName: string | undefined = existingFileName || undefined;
    let htmlContent: string | undefined = existingHtmlContent || undefined;
    let savedBody: string | undefined = bodyText || undefined;

    if (uploadedFile) {
      if (uploadedFile.size > MAX_UPLOAD_BYTES) {
        return fail("Uploaded file must be 10 MB or smaller.");
      }
      const ext = getFileExtension(uploadedFile.name);
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return fail("Unsupported file type. Upload .html, .md, .txt, or .pdf.");
      }
      fileName = uploadedFile.name;
      if (mode === "upload") source = "uploaded";

      if (ext === ".html" || ext === ".htm") {
        htmlContent = stripScriptTags(await uploadedFile.text());
      } else if (ext === ".md" || ext === ".txt") {
        savedBody = (await uploadedFile.text()).trim();
        htmlContent = undefined;
      }
    }

    const store = await readStore();
    const now = new Date().toISOString();
    const activeCount = store.subscribers.filter(
      (entry) => entry.status === "active",
    ).length;

    const draft = await mutateStore((current) => {
      const list = current.newsletters ?? [];
      const existing = draftId
        ? list.find((item) => item.id === draftId && item.status === "draft")
        : undefined;

      if (existing) {
        existing.subject = subject || "Untitled draft";
        existing.previewText = previewText || undefined;
        existing.body = savedBody;
        existing.htmlContent = htmlContent;
        existing.ctaLabel = ctaLabel || undefined;
        existing.ctaUrl = ctaUrl || undefined;
        existing.audience = audience;
        existing.selectedRecipientIds = selectedRecipientIds;
        existing.source = source;
        existing.fileName = fileName;
        existing.recipientCount =
          audience === "selected" ? selectedRecipientIds.length : activeCount;
        existing.updatedAt = now;
        existing.sentBy = session?.email ?? current.admin.email;
        return existing;
      }

      const created: AdminNewsletterCampaign = {
        id: `nld-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        status: "draft",
        subject: subject || "Untitled draft",
        previewText: previewText || undefined,
        body: savedBody,
        htmlContent,
        ctaLabel: ctaLabel || undefined,
        ctaUrl: ctaUrl || undefined,
        audience,
        selectedRecipientIds,
        source,
        fileName,
        recipientCount:
          audience === "selected" ? selectedRecipientIds.length : activeCount,
        deliveredCount: 0,
        failedCount: 0,
        deliveryMode: "draft",
        sentBy: session?.email ?? current.admin.email,
        sentAt: now,
        updatedAt: now,
      };

      current.newsletters = [created, ...list].slice(0, 60);
      return created;
    });

    return ok({ draft }, draftId ? 200 : 201);
  } catch (error) {
    return handleError(error);
  }
}
