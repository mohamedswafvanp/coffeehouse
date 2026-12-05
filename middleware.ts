import { NextResponse, type NextRequest } from "next/server";
import { CSRF_COOKIE, SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/env";
import { generateCsrfToken } from "@/lib/csrf";
import { createSessionToken, shouldRefreshSession, verifySessionToken, type Role } from "@/lib/session";
import { apiRole, isPublicPath, matches, adminPagePrefixes } from "@/lib/permissions";

function setSessionCookie(response: NextResponse, token: string, role: Role) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE[role],
  });
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const response = NextResponse.next();

  if (!request.cookies.get(CSRF_COOKIE)) {
    response.cookies.set(CSRF_COOKIE, generateCsrfToken(), {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 12 * 60 * 60,
    });
  }

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (session && shouldRefreshSession(session)) {
    setSessionCookie(
      response,
      await createSessionToken({
        id: session.sub,
        role: session.role,
        supplierId: session.supplierId,
        name: session.name,
      }),
      session.role,
    );
  }

  if (isPublicPath(pathname)) {
    if ((pathname === "/" || pathname === "/login") && session) {
      return NextResponse.redirect(new URL(session.role === "ADMIN" ? "/dashboard" : "/supplier", request.url));
    }
    return response;
  }

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Please log in", code: "unauthorized" }, { status: 401 });
    }
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  const role = apiRole(pathname, request.method);
  if (pathname.startsWith("/api/") && role && session.role !== role) {
    return NextResponse.json({ error: "Access denied", code: "forbidden" }, { status: 403 });
  }

  if (matches(pathname, adminPagePrefixes) && session.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/unauthorized", request.url));
  }

  if (pathname === "/supplier" || pathname.startsWith("/supplier/")) {
    if (session.role !== "ADMIN" && session.role !== "SUPPLIER") {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|receipts/|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico)$).*)"],
};
