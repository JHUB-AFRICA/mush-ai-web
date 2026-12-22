import { handleError, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { readStore } from "@/lib/admin/store";
import { isSmtpConfigured } from "@/lib/mailer";
import { mergeTemplatesWithDefaults } from "@/lib/message-templates";
import { isWhatsAppConfigured } from "@/lib/whatsapp";

export async function GET(): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const store = await readStore();
    return ok({
      templates: mergeTemplatesWithDefaults(store.messageTemplates),
      logs: store.outgoingLogs ?? [],
      status: {
        smtpConfigured: isSmtpConfigured(),
        whatsappConfigured: isWhatsAppConfigured(),
        whatsappEnvTemplateName: process.env.WHATSAPP_TEMPLATE_NAME?.trim() || "",
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
