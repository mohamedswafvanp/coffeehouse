import { NextResponse } from "next/server";
import { assertCsrf, clientIp, handleRoute } from "@/lib/api";
import { authenticate } from "@/lib/auth";
import { SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/env";
import { loginSchema } from "@/lib/validation";
import type { Role } from "@/lib/session";

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertCsrf(request);
    const input = loginSchema.parse(await request.json());
    const result = await authenticate({
      role: input.role,
      supplierId: input.supplierId,
      password: input.password,
      ip: clientIp(request),
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, retryAfter: result.retryAfter },
        {
          status: result.status,
          headers: result.retryAfter ? { "Retry-After": String(result.retryAfter) } : undefined,
        },
      );
    }

    const role: Role = result.user.role;
    const response = NextResponse.json({ user: result.user });
    response.cookies.set(SESSION_COOKIE, result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE[role],
    });
    return response;
  });
}
