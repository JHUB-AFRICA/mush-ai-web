import { asString, fail, handleError, isEmail, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import type { OutgoingTemplateId } from "@/lib/admin/types";
import { DEFAULT_OUTGOING_TEMPLATES } from "@/lib/message-templates";
import { sendTestTemplateMessage } from "@/lib/outgoing-messages";

const VALID_IDS = new Set<string>(DEFAULT_OUTGOING_TEMPLATES.map((t) => t.id));

export async function POST(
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

    const body = await readJson(request);
    const email = asString(body.email);
    const phone = asString(body.phone);

    if (!email && !phone) {
      return fail("Provide at least a test email address or WhatsApp phone number.");
    }
    if (email && !isEmail(email)) {
      return fail("Please enter a valid test email address.");
    }

    const result = await sendTestTemplateMessage({
      templateId: id as OutgoingTemplateId,
      email: email ?? undefined,
      phone: phone ?? undefined,
    });

    return ok({ result });
  } catch (error) {
    return handleError(error);
  }
}
