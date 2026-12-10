import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminSessionToken,
} from "@/lib/admin/session-token";

const NO_STORE_HEADER = "no-store, no-cache, must-revalidate, private";

function expireSessionCookie(response: NextResponse) {
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const rawToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const verified = verifyAdminSessionToken(rawToken);
  const isLoginRoute =
    pathname === "/admin/login" || pathname.startsWith("/admin/login/");

  if (isLoginRoute) {
    const response = NextResponse.next();
    response.headers.set("Cache-Control", NO_STORE_HEADER);
    if (rawToken && !verified) {
      expireSessionCookie(response);
    }
    return response;
  }

  if (!verified) {
    const loginUrl = new URL("/admin/login", request.url);
    if (pathname !== "/admin" || search) {
      loginUrl.searchParams.set("next", `${pathname}${search}`);
    }
    const response = NextResponse.redirect(loginUrl);
    response.headers.set("Cache-Control", NO_STORE_HEADER);
    if (rawToken) {
      expireSessionCookie(response);
    }
    return response;
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", NO_STORE_HEADER);
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
