import { fail, handleError, ok, readJson } from "@/lib/api";
import { createAdminSession, verifyAdminCredentials } from "@/lib/admin/auth";
import { adminLoginSchema } from "@/lib/schemas";

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJson(request);
    const parsed = adminLoginSchema.safeParse({
      email: typeof body.email === "string" ? body.email : "",
      password: typeof body.password === "string" ? body.password : "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Email and password are required");
    }

    const email = parsed.data.email.toLowerCase();
    const session = await verifyAdminCredentials(email, parsed.data.password);
    if (!session) return fail("Incorrect email or password", 401);

    await createAdminSession(session);
    return ok({ authenticated: true, role: session.role });
  } catch (error) {
    return handleError(error);
  }
}
