import { fail } from "@/lib/api";
import { getAdminSession } from "./auth";

/** Return an error Response when the request is not from the signed-in admin. */
export async function requireAdmin(): Promise<Response | null> {
  const session = await getAdminSession();
  return session ? null : fail("Admin authentication required", 401);
}
