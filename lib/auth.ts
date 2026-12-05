import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { createSessionToken, type Role } from "@/lib/session";

const MAX_ATTEMPTS = 5;
const LOCK_MS = 10 * 60 * 1000;

type Throttle = { count: number; lockedUntil: number | null };
const unknownThrottle = new Map<string, Throttle>();

export type LoginInput = {
  role: Role;
  supplierId?: string;
  password: string;
  ip?: string | null;
};

export type LoginResult =
  | { ok: true; user: { id: string; role: Role; supplierId: string | null; name: string }; token: string }
  | { ok: false; status: number; error: string; retryAfter?: number };

function unknownKey(input: LoginInput) {
  return `${input.role}:${(input.supplierId || "").trim().toUpperCase()}:${input.ip || ""}`;
}

function readUnknown(key: string): Throttle {
  const entry = unknownThrottle.get(key);
  if (!entry) return { count: 0, lockedUntil: null };
  if (entry.lockedUntil && entry.lockedUntil <= Date.now()) {
    unknownThrottle.delete(key);
    return { count: 0, lockedUntil: null };
  }
  return entry;
}

function failUnknown(key: string) {
  const entry = readUnknown(key);
  const count = entry.count + 1;
  const lockedUntil = count >= MAX_ATTEMPTS ? Date.now() + LOCK_MS : null;
  unknownThrottle.set(key, { count, lockedUntil });
  return lockedUntil ? Math.ceil(LOCK_MS / 1000) : undefined;
}

function retryAfter(lockedUntil: Date | null) {
  if (!lockedUntil || lockedUntil.getTime() <= Date.now()) return undefined;
  return Math.ceil((lockedUntil.getTime() - Date.now()) / 1000);
}

export async function authenticate(input: LoginInput): Promise<LoginResult> {
  const key = unknownKey(input);
  const throttled = readUnknown(key);
  if (throttled.lockedUntil) {
    return {
      ok: false,
      status: 429,
      error: "Too many failed attempts. Try again in 10 minutes.",
      retryAfter: Math.ceil((throttled.lockedUntil - Date.now()) / 1000),
    };
  }

  const user =
    input.role === "ADMIN"
      ? await prisma.user.findFirst({ where: { role: "ADMIN" } })
      : await prisma.user.findUnique({
          where: { supplierId: (input.supplierId || "").trim().toUpperCase() },
        });

  if (!user || (input.role === "SUPPLIER" && user.role !== "SUPPLIER")) {
    const retryAfterSeconds = failUnknown(key);
    await logAudit({
      action: "LOGIN_FAILED",
      details: `Unknown ${input.role.toLowerCase()} identifier`,
      role: input.role,
      ip: input.ip ?? null,
    });
    return {
      ok: false,
      status: retryAfterSeconds ? 429 : 401,
      error: retryAfterSeconds
        ? "Too many failed attempts. Try again in 10 minutes."
        : "Invalid credentials",
      retryAfter: retryAfterSeconds,
    };
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    return {
      ok: false,
      status: 429,
      error: "Account locked for 10 minutes after 5 failed attempts.",
      retryAfter: retryAfter(user.lockedUntil),
    };
  }

  if (!user.active) {
    return { ok: false, status: 403, error: "This account is inactive. Contact the administrator." };
  }

  const matches = await bcrypt.compare(input.password, user.passwordHash);
  if (!matches) {
    const count = user.failedAttempts + 1;
    const lock = count >= MAX_ATTEMPTS ? new Date(Date.now() + LOCK_MS) : null;
    await prisma.user.update({
      where: { id: user.id },
      data: { failedAttempts: count, lockedUntil: lock },
    });
    await logAudit({
      action: lock ? "LOGIN_LOCKED" : "LOGIN_FAILED",
      actorId: user.id,
      actorName: user.name,
      role: input.role,
      ip: input.ip ?? null,
    });
    return {
      ok: false,
      status: lock ? 429 : 401,
      error: lock
        ? "Account locked for 10 minutes after 5 failed attempts."
        : "Invalid credentials",
      retryAfter: retryAfter(lock),
    };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedAttempts: 0, lockedUntil: null },
  });
  unknownThrottle.delete(key);

  const role: Role = user.role === "ADMIN" ? "ADMIN" : "SUPPLIER";
  const token = await createSessionToken({
    id: user.id,
    role,
    supplierId: user.supplierId,
    name: user.name,
  });

  await logAudit({
    action: "LOGIN_SUCCESS",
    actorId: user.id,
    actorName: user.name,
    role,
    ip: input.ip ?? null,
  });

  return {
    ok: true,
    user: { id: user.id, role, supplierId: user.supplierId, name: user.name },
    token,
  };
}
