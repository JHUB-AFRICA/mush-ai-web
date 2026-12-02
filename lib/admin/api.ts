import { fail } from "@/lib/api";
import { getAdminSession, type AdminSession } from "./auth";

/** Return an error Response when the request is not from a signed-in admin. */
export async function requireAdmin(): Promise<Response | null> {
  const session = await getAdminSession();
  return session ? null : fail("Admin authentication required", 401);
}

/**
 * Only the primary (owner) administrator may invite or remove other admins.
 * Returns `{ session }` when allowed, or `{ error: Response }` otherwise.
 */
export async function requireOwnerAdmin(): Promise<
  { session: AdminSession; error: null } | { session: null; error: Response }
> {
  const session = await getAdminSession();
  if (!session) {
    return { session: null, error: fail("Admin authentication required", 401) };
  }
  if (session.role !== "owner") {
    return {
      session: null,
      error: fail(
        "Only the primary administrator can invite or remove admins.",
        403,
      ),
    };
  }
  return { session, error: null };
}
