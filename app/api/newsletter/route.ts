import { queryOne } from "@/lib/db";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { newsletterSchema } from "@/lib/schemas";
import { sendNewsletterWelcomeEmail } from "@/lib/outgoing-messages";

/**
 * POST /api/newsletter — subscribe an email to the newsletter.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJson(request);
    const parsed = newsletterSchema.safeParse({
      email: typeof body.email === "string" ? body.email : "",
    });

    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "A valid email address is required",
      );
    }

    const email = parsed.data.email.toLowerCase();

    // `ON CONFLICT ... DO UPDATE` keeps this idempotent: subscribing twice
    // is a success, not a duplicate error.
    const row = await queryOne<{ id: string; created_at: Date }>(
      `INSERT INTO newsletter_subscribers (email)
       VALUES ($1)
       ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
       RETURNING id, created_at`,
      [email],
    );

    const requestOrigin = new URL(request.url).origin;
    void sendNewsletterWelcomeEmail({ email, requestOrigin }).catch((err) => {
      console.warn("[newsletter] Welcome email failed:", (err as Error)?.message);
    });

    return ok({ subscribed: true, id: row?.id ?? null }, 201);
  } catch (error) {
    return handleError(error);
  }
}
