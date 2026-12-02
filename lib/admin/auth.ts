import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { hashPassword, verifyPassword } from "./password";
import { mutateStore, readStore } from "./store";
import type { AdminRole } from "./types";

const COOKIE_NAME = "smartmush_admin_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7;
const SESSION_PAYLOAD = "admin";

export type AdminSession = {
  email: string;
  role: AdminRole;
};

function sessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_SESSION_SECRET must be set in production");
  }
  return "smartmushroom-local-admin-session-secret-change-me";
}

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Verifies login credentials against the primary owner admin AND invited admins.
 */
export async function verifyAdminCredentials(
  email: string,
  password: string,
): Promise<AdminSession | null> {
  const store = await readStore();
  const normalized = email.trim().toLowerCase();

  if (normalized === store.admin.email.toLowerCase()) {
    if (verifyPassword(password, store.admin.passwordHash)) {
      return { email: store.admin.email, role: "owner" };
    }
    return null;
  }

  const invited = (store.invitedAdmins ?? []).find(
    (entry) => entry.email.toLowerCase() === normalized,
  );
  if (invited && verifyPassword(password, invited.passwordHash)) {
    return { email: invited.email, role: "invited" };
  }

  return null;
}

export async function createAdminSession(identity?: AdminSession): Promise<void> {
  const store = await readStore();
  const target: AdminSession = identity ?? {
    email: store.admin.email,
    role: "owner",
  };
  const expiresAt = Date.now() + SESSION_MAX_AGE * 1000;
  const payload = Buffer.from(
    JSON.stringify({
      sub: SESSION_PAYLOAD,
      email: target.email,
      role: target.role,
      exp: expiresAt,
    }),
  ).toString("base64url");
  const token = `${payload}.${sign(payload)}`;

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeEqual(signature, sign(payload))) {
    return null;
  }

  let parsed: {
    sub?: string;
    email?: string;
    role?: AdminRole;
    exp?: number;
  };

  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      parsed.sub !== SESSION_PAYLOAD ||
      !parsed.exp ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
  } catch {
    return null;
  }

  const store = await readStore();

  // Invited admin session: verify they still exist (immediate revocation on removal)
  if (parsed.role === "invited") {
    const email = parsed.email?.toLowerCase();
    const stillActive = (store.invitedAdmins ?? []).find(
      (entry) => entry.email.toLowerCase() === email,
    );
    if (!stillActive) return null;
    return { email: stillActive.email, role: "invited" };
  }

  // Primary owner admin (also backward-compatible with older cookies lacking `role`)
  return { email: store.admin.email, role: "owner" };
}

export async function clearAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function updateAdminCredentials(input: {
  email?: string;
  currentPassword: string;
  newPassword?: string;
}): Promise<boolean> {
  const session = await getAdminSession();
  if (!session) return false;

  const store = await readStore();

  if (session.role === "invited") {
    const invited = (store.invitedAdmins ?? []).find(
      (entry) => entry.email.toLowerCase() === session.email.toLowerCase(),
    );
    if (!invited || !verifyPassword(input.currentPassword, invited.passwordHash)) {
      return false;
    }

    let updatedEmail = invited.email;
    await mutateStore((draft) => {
      const target = (draft.invitedAdmins ?? []).find(
        (entry) => entry.id === invited.id,
      );
      if (!target) return;
      if (input.email?.trim()) {
        target.email = input.email.trim().toLowerCase();
        updatedEmail = target.email;
      }
      if (input.newPassword) {
        target.passwordHash = hashPassword(input.newPassword);
      }
    });

    await createAdminSession({ email: updatedEmail, role: "invited" });
    return true;
  }

  if (!verifyPassword(input.currentPassword, store.admin.passwordHash)) {
    return false;
  }

  let updatedEmail = store.admin.email;
  await mutateStore((draft) => {
    if (input.email?.trim()) {
      draft.admin.email = input.email.trim().toLowerCase();
      updatedEmail = draft.admin.email;
    }
    if (input.newPassword) {
      draft.admin.passwordHash = hashPassword(input.newPassword);
    }
  });

  await createAdminSession({ email: updatedEmail, role: "owner" });
  return true;
}
