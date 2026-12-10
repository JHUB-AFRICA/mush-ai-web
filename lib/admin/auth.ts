import { cookies } from "next/headers";
import { hashPassword, verifyPassword } from "./password";
import {
  ADMIN_SESSION_COOKIE,
  signAdminSessionToken,
  verifyAdminSessionToken,
} from "./session-token";
import { mutateStore, readStore } from "./store";
import type { AdminRole } from "./types";

export type AdminSession = {
  email: string;
  role: AdminRole;
};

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
  const token = signAdminSessionToken(target);

  const cookieStore = await cookies();
  // Browser session cookie (no maxAge) so closing the browser ends the admin session;
  // server-side token expiry enforces an 8-hour ceiling regardless.
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  const parsed = verifyAdminSessionToken(token);
  if (!parsed) return null;

  const store = await readStore();

  // Invited admin session: verify they still exist (immediate revocation on removal)
  if (parsed.role === "invited") {
    const stillActive = (store.invitedAdmins ?? []).find(
      (entry) => entry.email.toLowerCase() === parsed.email,
    );
    if (!stillActive) return null;
    return { email: stillActive.email, role: "invited" };
  }

  // Primary owner admin: require strict email match with current owner account
  if (parsed.email !== store.admin.email.toLowerCase()) {
    return null;
  }

  return { email: store.admin.email, role: "owner" };
}

export async function clearAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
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
