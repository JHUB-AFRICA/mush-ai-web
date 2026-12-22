import { fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import type { OutgoingTemplateId } from "@/lib/admin/types";
import { DEFAULT_OUTGOING_TEMPLATES } from "@/lib/message-templates";
import { sendTestTemplateMessage } from "@/lib/outgoing-messages";
import { adminTestTemplateSchema } from "@/lib/schemas";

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
    const parsed = adminTestTemplateSchema.safeParse({
      email: typeof body.email === "string" && body.email.trim() ? body.email : undefined,
      phone: typeof body.phone === "string" && body.phone.trim() ? body.phone : undefined,
    });
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ??
          "Provide a valid test email address or WhatsApp phone number.",
      );
    }

    const result = await sendTestTemplateMessage({
      templateId: id as OutgoingTemplateId,
      email: parsed.data.email,
      phone: parsed.data.phone,
    });

    return ok({ result });
  } catch (error) {
    return handleError(error);
  }
}
