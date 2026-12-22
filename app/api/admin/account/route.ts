import { fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { updateAdminCredentials } from "@/lib/admin/auth";
import { adminAccountSchema } from "@/lib/schemas";

export async function PATCH(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const body = await readJson(request);
    const parsed = adminAccountSchema.safeParse({
      email: typeof body.email === "string" ? body.email : "",
      currentPassword:
        typeof body.currentPassword === "string" ? body.currentPassword : "",
      newPassword:
        typeof body.newPassword === "string" && body.newPassword.length > 0
          ? body.newPassword
          : undefined,
    });

    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid account details");
    }

    const email = parsed.data.email.toLowerCase();
    const updated = await updateAdminCredentials({
      email,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
    });

    if (!updated) return fail("Current password is incorrect", 401);
    return ok({ updated: true, email });
  } catch (error) {
    return handleError(error);
  }
}
