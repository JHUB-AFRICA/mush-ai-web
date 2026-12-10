import { createHmac, timingSafeEqual } from "node:crypto";
import type { AdminRole } from "./types";

export const ADMIN_SESSION_COOKIE = "smartmush_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours max lifetime
const SESSION_PAYLOAD_SUB = "admin";
const SESSION_VERSION = 2;

export type VerifiedAdminToken = {
  email: string;
  role: AdminRole;
  exp: number;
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

export function signAdminSessionToken(identity: {
  email: string;
  role: AdminRole;
}): string {
  const expiresAt = Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000;
  const payload = Buffer.from(
    JSON.stringify({
      v: SESSION_VERSION,
      sub: SESSION_PAYLOAD_SUB,
      email: identity.email.trim().toLowerCase(),
      role: identity.role,
      exp: expiresAt,
    }),
  ).toString("base64url");

  return `${payload}.${sign(payload)}`;
}

export function verifyAdminSessionToken(
  token: string | undefined,
): VerifiedAdminToken | null {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!payload || !signature || !safeEqual(signature, sign(payload))) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as {
      v?: unknown;
      sub?: unknown;
      email?: unknown;
      role?: unknown;
      exp?: unknown;
    };

    if (
      parsed.v !== SESSION_VERSION ||
      parsed.sub !== SESSION_PAYLOAD_SUB ||
      typeof parsed.email !== "string" ||
      !parsed.email.trim() ||
      (parsed.role !== "owner" && parsed.role !== "invited") ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    return {
      email: parsed.email.trim().toLowerCase(),
      role: parsed.role,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
