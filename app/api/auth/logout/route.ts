import { NextResponse } from "next/server";
import { currentSession } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { CSRF_COOKIE, SESSION_COOKIE } from "@/lib/env";

export async function POST(request: Request) {
  const session = await currentSession(request);
  await logAudit({
    action: "LOGOUT",
    actorId: session?.sub ?? null,
    role: session?.role ?? null,
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  });
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);
  response.cookies.delete(CSRF_COOKIE);
  return response;
}
