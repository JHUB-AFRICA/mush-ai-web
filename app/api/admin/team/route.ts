import { randomBytes } from "node:crypto";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { requireOwnerAdmin } from "@/lib/admin/api";
import { hashPassword } from "@/lib/admin/password";
import { mutateStore } from "@/lib/admin/store";
import { resolvePublicAppUrl } from "@/lib/order-notifications";
import { sendAdminInviteTemplatedEmail } from "@/lib/outgoing-messages";
import { adminInviteSchema } from "@/lib/schemas";
import type { InvitedAdmin } from "@/lib/admin/types";

function generateTempPassword(): string {
  const token = randomBytes(4).toString("hex").toUpperCase();
  return `SM-${token.slice(0, 4)}-${token.slice(4)}!`;
}

/**
 * POST /api/admin/team — Primary admin invites a new admin by email.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireOwnerAdmin();
    if (auth.error) return auth.error;

    const body = await readJson(request);
    const parsed = adminInviteSchema.safeParse({
      email: typeof body.email === "string" ? body.email : "",
      name: typeof body.name === "string" && body.name.trim() ? body.name : undefined,
      temporaryPassword:
        typeof body.temporaryPassword === "string" && body.temporaryPassword.trim()
          ? body.temporaryPassword
          : undefined,
    });

    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Please check the invitation details.",
      );
    }

    const email = parsed.data.email.toLowerCase();
    const name = parsed.data.name;
    const temporaryPassword = parsed.data.temporaryPassword || generateTempPassword();

    const created = await mutateStore((store) => {
      if (store.admin.email.toLowerCase() === email) {
        return { conflict: "This email already belongs to the primary admin." as const };
      }

      const list = store.invitedAdmins ?? [];
      if (list.some((entry) => entry.email.toLowerCase() === email)) {
        return { conflict: "An admin with this email has already been invited." as const };
      }

      const record: InvitedAdmin = {
        id: `adm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        email,
        name,
        passwordHash: hashPassword(temporaryPassword),
        role: "invited",
        invitedBy: auth.session.email,
        invitedAt: new Date().toISOString(),
      };

      store.invitedAdmins = [record, ...list];
      const { passwordHash: _hash, ...safe } = record;
      return { admin: safe };
    });

    if ("conflict" in created && created.conflict) {
      return fail(created.conflict, 409);
    }

    const loginUrl = `${resolvePublicAppUrl(new URL(request.url).origin)}/admin/login`;
    const emailResult = await sendAdminInviteTemplatedEmail({
      to: email,
      name,
      invitedBy: auth.session.email,
      temporaryPassword,
      loginUrl,
    });

    return ok(
      {
        admin: created.admin,
        temporaryPassword,
        emailSent: emailResult.sent,
        emailSkipped: emailResult.skipped ?? false,
      },
      201,
    );
  } catch (error) {
    return handleError(error);
  }
}
