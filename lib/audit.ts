import { prisma } from "@/lib/prisma";
import type { Role } from "@/lib/session";

export type AuditEntry = {
  action: string;
  details?: string;
  actorId?: string | null;
  actorName?: string | null;
  role?: Role | null;
  ip?: string | null;
};

export async function logAudit(entry: AuditEntry) {
  try {
    await prisma.auditLog.create({
      data: {
        action: entry.action,
        details: entry.details,
        actorId: entry.actorId ?? null,
        actorName: entry.actorName ?? null,
        role: entry.role ?? null,
        ip: entry.ip ?? null,
      },
    });
  } catch (error) {
    console.error("Audit log write failed", error);
  }
}

export function requestIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    null
  );
}
