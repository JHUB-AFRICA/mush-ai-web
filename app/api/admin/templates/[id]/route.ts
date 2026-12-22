import { fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";
import type {
  OutgoingEmailTemplateConfig,
  OutgoingTemplateId,
  OutgoingWhatsAppTemplateConfig,
} from "@/lib/admin/types";
import {
  DEFAULT_OUTGOING_TEMPLATES,
  getDefaultTemplate,
  mergeTemplatesWithDefaults,
} from "@/lib/message-templates";

const VALID_IDS = new Set<string>(DEFAULT_OUTGOING_TEMPLATES.map((t) => t.id));

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;
    if (!VALID_IDS.has(id)) {
      return fail("Message template not found", 404);
    }

    const templateId = id as OutgoingTemplateId;
    const body = await readJson(request);
    const reset = body.reset === true;

    const updated = await mutateStore((store) => {
      const templates = mergeTemplatesWithDefaults(store.messageTemplates);
      const index = templates.findIndex((t) => t.id === templateId);
      if (index === -1) return null;

      if (reset) {
        const fresh = getDefaultTemplate(templateId);
        fresh.updatedAt = new Date().toISOString();
        templates[index] = fresh;
        store.messageTemplates = templates;
        return fresh;
      }

      const current = templates[index];
      const nextEmail =
        body.email && typeof body.email === "object"
          ? (body.email as Partial<OutgoingEmailTemplateConfig>)
          : null;
      const nextWhatsApp =
        body.whatsapp && typeof body.whatsapp === "object"
          ? (body.whatsapp as Partial<OutgoingWhatsAppTemplateConfig>)
          : null;

      if (nextEmail) {
        if (typeof nextEmail.enabled === "boolean") {
          current.email.enabled = nextEmail.enabled;
        }
        if (typeof nextEmail.subject === "string" && nextEmail.subject.trim()) {
          current.email.subject = nextEmail.subject.trim();
        }
        if (typeof nextEmail.heading === "string" && nextEmail.heading.trim()) {
          current.email.heading = nextEmail.heading.trim();
        }
        if (typeof nextEmail.body === "string" && nextEmail.body.trim()) {
          current.email.body = nextEmail.body;
        }
        if (typeof nextEmail.ctaLabel === "string") {
          current.email.ctaLabel = nextEmail.ctaLabel.trim() || undefined;
        }
        if (typeof nextEmail.ctaUrl === "string") {
          current.email.ctaUrl = nextEmail.ctaUrl.trim() || undefined;
        }
        if (typeof nextEmail.footerNote === "string") {
          current.email.footerNote = nextEmail.footerNote.trim() || undefined;
        }
      }

      if (nextWhatsApp && current.whatsapp.supported) {
        if (typeof nextWhatsApp.enabled === "boolean") {
          current.whatsapp.enabled = nextWhatsApp.enabled;
        }
        if (
          nextWhatsApp.category === "UTILITY" ||
          nextWhatsApp.category === "MARKETING"
        ) {
          current.whatsapp.category = nextWhatsApp.category;
        }
        if (typeof nextWhatsApp.metaTemplateName === "string") {
          current.whatsapp.metaTemplateName = nextWhatsApp.metaTemplateName.trim();
        }
        if (typeof nextWhatsApp.metaTemplateLanguage === "string") {
          current.whatsapp.metaTemplateLanguage =
            nextWhatsApp.metaTemplateLanguage.trim() || "en_US";
        }
        if (typeof nextWhatsApp.hasDocumentHeader === "boolean") {
          current.whatsapp.hasDocumentHeader = nextWhatsApp.hasDocumentHeader;
        }
        if (Array.isArray(nextWhatsApp.parameterMapping)) {
          current.whatsapp.parameterMapping = nextWhatsApp.parameterMapping
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean)
            .slice(0, 12);
        }
        if (
          typeof nextWhatsApp.fallbackBody === "string" &&
          nextWhatsApp.fallbackBody.trim()
        ) {
          current.whatsapp.fallbackBody = nextWhatsApp.fallbackBody;
        }
      }

      current.updatedAt = new Date().toISOString();
      templates[index] = current;
      store.messageTemplates = templates;
      return current;
    });

    if (!updated) return fail("Message template not found", 404);
    return ok({ template: updated });
  } catch (error) {
    return handleError(error);
  }
}
