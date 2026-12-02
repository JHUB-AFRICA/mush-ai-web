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

    const session = await verifyAdminCredentials(email, password);
    if (!session) return fail("Incorrect email or password", 401);

    await createAdminSession(session);
    return ok({ authenticated: true, role: session.role });
  } catch (error) {
    return handleError(error);
  }
}
