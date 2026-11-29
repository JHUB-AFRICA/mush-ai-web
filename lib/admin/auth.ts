import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { hashPassword, verifyPassword } from "./password";
import { mutateStore, readStore } from "./store";

const COOKIE_NAME = "smartmush_admin_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7;
const SESSION_PAYLOAD = "admin";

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

export async function verifyAdminCredentials(
  email: string,
  password: string,
): Promise<boolean> {
  const store = await readStore();
  if (email.trim().toLowerCase() !== store.admin.email.toLowerCase()) {
    return false;
  }
  return verifyPassword(password, store.admin.passwordHash);
}

export async function createAdminSession(): Promise<void> {
  const expiresAt = Date.now() + SESSION_MAX_AGE * 1000;
  const payload = Buffer.from(
    JSON.stringify({ sub: SESSION_PAYLOAD, exp: expiresAt }),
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

export async function getAdminSession(): Promise<{ email: string } | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeEqual(signature, sign(payload))) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { sub?: string; exp?: number };
    if (parsed.sub !== SESSION_PAYLOAD || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
  } catch {
    return null;
  }

  const store = await readStore();
  return { email: store.admin.email };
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
  const store = await readStore();
  if (!verifyPassword(input.currentPassword, store.admin.passwordHash)) {
    return false;
  }

  await mutateStore((draft) => {
    if (input.email?.trim()) draft.admin.email = input.email.trim().toLowerCase();
    if (input.newPassword) {
      draft.admin.passwordHash = hashPassword(input.newPassword);
    }
  });

  await createAdminSession();
  return true;
}
