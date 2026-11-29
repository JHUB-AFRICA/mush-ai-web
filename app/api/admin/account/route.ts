import { asString, fail, handleError, isEmail, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { updateAdminCredentials } from "@/lib/admin/auth";

export async function PATCH(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const body = await readJson(request);
    const currentPassword = asString(body.currentPassword);
    const email = asString(body.email)?.toLowerCase();
    const newPassword = asString(body.newPassword);

    if (!currentPassword) return fail("Current password is required");
    if (!email || !isEmail(email)) return fail("A valid admin email is required");
    if (newPassword && newPassword.length < 8) {
      return fail("New password must be at least 8 characters");
    }

    const updated = await updateAdminCredentials({
      email,
      currentPassword,
      newPassword: newPassword ?? undefined,
    });

    if (!updated) return fail("Current password is incorrect", 401);
    return ok({ updated: true, email });
  } catch (error) {
    return handleError(error);
  }
}
