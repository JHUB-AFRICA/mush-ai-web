import { randomBytes } from "node:crypto";
import { asString, fail, handleError, isEmail, ok, readJson } from "@/lib/api";
import { requireOwnerAdmin } from "@/lib/admin/api";
import { hashPassword } from "@/lib/admin/password";
import { mutateStore } from "@/lib/admin/store";
import { resolvePublicAppUrl } from "@/lib/order-notifications";
import type { InvitedAdmin } from "@/lib/admin/types";

function generateTempPassword(): string {
  const token = randomBytes(4).toString("hex").toUpperCase();
  return `SM-${token.slice(0, 4)}-${token.slice(4)}!`;
}

async function sendAdminInviteEmail(params: {
  to: string;
  name?: string;
  invitedBy: string;
  temporaryPassword: string;
  loginUrl: string;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() ||
    "SmartMushroom <orders@smartmushroom.co.ke>";

  if (!apiKey) {
    console.info(
      `[Admin Invite] RESEND_API_KEY not configured. Invite created for ${params.to} (temp password: ${params.temporaryPassword}).`,
    );
    return { sent: false, skipped: true };
  }

  const greeting = params.name ? `Hello ${params.name},` : "Hello,";
  const html = `
    <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#fffdfb;border:1px solid #d7cfc9;border-radius:14px;color:#231916;">
      <p style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#052d16;margin:0 0 8px;">
        SmartMushroom Admin Console
      </p>
      <h1 style="font-size:20px;margin:0 0 12px;color:#052d16;">You've been invited as an administrator</h1>
      <p style="font-size:14px;line-height:1.6;color:#424842;">
        ${greeting} <strong>${params.invitedBy}</strong> has invited you to manage the SmartMushroom store console.
      </p>
      <div style="background:#fff1ec;border-radius:10px;padding:14px 16px;margin:18px 0;font-size:13px;">
        <p style="margin:0 0 6px;"><strong>Sign-in Email:</strong> ${params.to}</p>
        <p style="margin:0;"><strong>Temporary Password:</strong> <code>${params.temporaryPassword}</code></p>
      </div>
      <p style="font-size:13px;color:#555b55;">
        Sign in below and change your password right away in Settings.
      </p>
      <a href="${params.loginUrl}" style="display:inline-block;margin-top:10px;background:#052d16;color:#ffffff;padding:10px 20px;border-radius:10px;text-decoration:none;font-size:13px;font-weight:600;">
        Open Admin Console
      </a>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: "You've been invited to the SmartMushroom Admin Console",
        html,
        text: `${greeting}\n\n${params.invitedBy} invited you to the SmartMushroom Admin Console.\n\nLogin: ${params.loginUrl}\nEmail: ${params.to}\nTemporary Password: ${params.temporaryPassword}\n\nPlease change your password in Settings after signing in.`,
      }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      return {
        sent: false,
        error: data?.message || `Email provider returned HTTP ${res.status}`,
      };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Failed to send invite email",
    };
  }
}

/**
 * POST /api/admin/team — Primary admin invites a new admin by email.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireOwnerAdmin();
    if (auth.error) return auth.error;

    const body = await readJson(request);
    const email = asString(body.email)?.toLowerCase();
    const name = asString(body.name) ?? undefined;
    const customPassword = asString(body.temporaryPassword);

    if (!email || !isEmail(email)) {
      return fail("Please enter a valid email address for the new admin.");
    }
    if (customPassword && customPassword.length < 8) {
      return fail("Temporary password must be at least 8 characters.");
    }

    const temporaryPassword = customPassword || generateTempPassword();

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
    const emailResult = await sendAdminInviteEmail({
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
