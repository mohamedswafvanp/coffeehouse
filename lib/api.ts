import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { agentApiKey, cronSecret, SESSION_COOKIE } from "@/lib/env";
import { isCsrfValid, parseCookies } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { verifySessionToken, type Role } from "@/lib/session";
import { requestIp } from "@/lib/audit";

export type RouteContext = { params: Promise<Record<string, string>> };

export type AuthUser = {
  id: string;
  role: Role;
  supplierId: string | null;
  name: string;
  phone: string | null;
  active: boolean;
};

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = "error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function apiOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export async function handleRoute(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid input", code: "validation_error", issues: error.issues },
        { status: 400 },
      );
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "A record with these details already exists", code: "conflict" }, { status: 409 });
    }
    console.error("API error", error);
    return NextResponse.json({ error: "Something went wrong", code: "internal_error" }, { status: 500 });
  }
}

export async function currentSession(request: Request) {
  const token = parseCookies(request.headers.get("cookie"))[SESSION_COOKIE];
  return verifySessionToken(token);
}

export async function requireUser(request: Request, roles?: Role[]): Promise<AuthUser> {
  const session = await currentSession(request);
  if (!session) throw new ApiError(401, "Please log in", "unauthorized");
  const user = await prisma.user.findUnique({ where: { id: session.sub } });
  if (!user || !user.active) throw new ApiError(401, "Account is not active", "unauthorized");
  const role: Role = user.role === "ADMIN" ? "ADMIN" : "SUPPLIER";
  if (roles && !roles.includes(role)) throw new ApiError(403, "Access denied", "forbidden");
  return {
    id: user.id,
    role,
    supplierId: user.supplierId,
    name: user.name,
    phone: user.phone,
    active: user.active,
  };
}

export function assertCsrf(request: Request) {
  const method = request.method.toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return;
  if (!isCsrfValid(request)) throw new ApiError(403, "Invalid CSRF token", "csrf_failed");
}

export function withAuth<T>(
  roles: Role[] | undefined,
  handler: (request: Request, context: RouteContext, user: AuthUser) => Promise<Response> | Response,
) {
  return async (request: Request, context: RouteContext) =>
    handleRoute(async () => {
      assertCsrf(request);
      const user = await requireUser(request, roles);
      return handler(request, context, user);
    });
}

export function withAgentKey(
  handler: (request: Request, context: RouteContext) => Promise<Response> | Response,
) {
  return async (request: Request, context: RouteContext) =>
    handleRoute(async () => {
      const supplied = request.headers.get("x-agent-key");
      if (!supplied || supplied !== agentApiKey()) {
        throw new ApiError(401, "Invalid print agent key", "invalid_agent_key");
      }
      return handler(request, context);
    });
}

export function withCronSecret(
  handler: (request: Request, context: RouteContext) => Promise<Response> | Response,
) {
  return async (request: Request, context: RouteContext) =>
    handleRoute(async () => {
      if (request.headers.get("x-cron-secret") !== cronSecret()) {
        throw new ApiError(401, "Invalid cron secret", "invalid_cron_secret");
      }
      return handler(request, context);
    });
}

export function clientIp(request: Request) {
  return requestIp(request);
}
