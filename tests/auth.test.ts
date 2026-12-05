import { afterEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { authenticate } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSessionToken, verifySessionToken } from "@/lib/session";

const sampleUser = {
  id: "user-test-id",
  role: "SUPPLIER" as const,
  supplierId: "TEST999",
  name: "Test Supplier",
};

afterEach(() => {
  vi.useRealTimers();
});

describe("session authentication", () => {
  it("creates and verifies a signed session token", async () => {
    const token = await createSessionToken(sampleUser);
    const session = await verifySessionToken(token);
    expect(session).toMatchObject({
      sub: sampleUser.id,
      role: "SUPPLIER",
      supplierId: sampleUser.supplierId,
    });
  });

  it("rejects a tampered token", async () => {
    const token = await createSessionToken(sampleUser);
    const tampered = `${token.slice(0, -2)}xy`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });

  it("expires supplier sessions after 12 hours", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const token = await createSessionToken(sampleUser);
    vi.setSystemTime(new Date("2026-01-01T12:01:00Z"));
    expect(await verifySessionToken(token)).toBeNull();
  });

  it("locks an account after five failed password attempts", async () => {
    const supplierId = `AUTH${Date.now()}`;
    const user = await prisma.user.create({
      data: {
        role: "SUPPLIER",
        supplierId,
        name: "Lockout Test",
        passwordHash: await bcrypt.hash("correct123", 4),
        active: true,
      },
    });

    try {
      const results = [];
      for (let attempt = 0; attempt < 5; attempt += 1) {
        results.push(
          await authenticate({ role: "SUPPLIER", supplierId, password: "wrong-pass", ip: "127.0.0.1" }),
        );
      }
      expect(results.slice(0, 4).every((result) => result.ok === false && result.status === 401)).toBe(true);
      expect(results[4]).toMatchObject({ ok: false, status: 429 });

      const locked = await prisma.user.findUnique({ where: { id: user.id } });
      expect(locked?.failedAttempts).toBe(5);
      expect(locked?.lockedUntil).not.toBeNull();

      const correct = await authenticate({ role: "SUPPLIER", supplierId, password: "correct123", ip: "127.0.0.1" });
      expect(correct).toMatchObject({ ok: false, status: 429 });
    } finally {
      await prisma.auditLog.deleteMany({ where: { actorId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
  });
});
