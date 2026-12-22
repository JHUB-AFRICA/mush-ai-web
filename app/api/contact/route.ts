import { queryOne } from "@/lib/db";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { contactFormSchema } from "@/lib/schemas";
import { sendContactFormAutomations } from "@/lib/outgoing-messages";

/**
 * POST /api/contact — store a message from the contact form.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJson(request);
    const parsed = contactFormSchema.safeParse({
      name: typeof body.name === "string" ? body.name : "",
      email: typeof body.email === "string" ? body.email : "",
      subject: typeof body.subject === "string" ? body.subject : "",
      message: typeof body.message === "string" ? body.message : "",
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return fail(firstIssue?.message ?? "Please check your form details.");
    }

    const name = parsed.data.name;
    const email = parsed.data.email.toLowerCase();
    const subject = parsed.data.subject;
    const message = parsed.data.message;

    const row = await queryOne<{ id: string }>(
      `INSERT INTO contact_messages (name, email, subject, message)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [name, email, subject, message],
    ).catch(() => null);

    // Also sync into the admin store so messages show up immediately in Admin Dashboard
    try {
      const { mutateStore } = await import("@/lib/admin/store");
      await mutateStore((store) => {
        store.messages.unshift({
          id: row?.id ? `msg-${row.id.slice(0, 8)}` : `msg-${Date.now()}`,
          name,
          email,
          subject,
          body: message,
          status: "unread",
          source: "contact_form",
          context: "Website Contact & Inquiry Form",
          createdAt: new Date().toISOString(),
        });
      });
    } catch {
      // Continue even if local store synchronization encounters issues
    }

    // Automatically send customer acknowledgement email and forward inquiry to supportEmail
    void sendContactFormAutomations({
      name,
      email,
      subject,
      message,
    }).catch((err) => {
      console.warn("[contact] Automated email dispatch failed:", (err as Error)?.message);
    });

    return ok({ received: true, id: row?.id ?? null }, 201);
  } catch (error) {
    return handleError(error);
  }
}
