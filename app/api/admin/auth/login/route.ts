import { asString, fail, handleError, ok, readJson } from "@/lib/api";
import { createAdminSession, verifyAdminCredentials } from "@/lib/admin/auth";

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJson(request);
    const email = asString(body.email)?.toLowerCase();
    const password = asString(body.password);

    if (!email || !password) {
      return fail("Email and password are required");
    }

    const valid = await verifyAdminCredentials(email, password);
    if (!valid) return fail("Incorrect email or password", 401);

    await createAdminSession();
    return ok({ authenticated: true });
  } catch (error) {
    return handleError(error);
  }
}
