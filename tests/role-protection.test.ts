import { describe, expect, it } from "vitest";
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/env";
import { withAuth } from "@/lib/api";
import { apiRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { createSessionToken } from "@/lib/session";

const context = { params: Promise.resolve({}) };
const protectedHandler = withAuth(["ADMIN"], () => NextResponse.json({ ok: true }));

describe("role protection", () => {
  it("maps admin-only and shared API routes", () => {
    expect(apiRole("/api/expenses", "GET")).toBe("ADMIN");
    expect(apiRole("/api/menu/items", "POST")).toBe("ADMIN");
    expect(apiRole("/api/menu", "GET")).toBeNull();
    expect(apiRole("/api/orders", "POST")).toBeNull();
    expect(apiRole("/api/reports?format=csv", "GET")).toBe("ADMIN");
  });

  it("rejects unauthenticated API requests", async () => {
    const request = new Request("http://localhost/api/expenses");
    const response = await protectedHandler(request, context);
    expect(response.status).toBe(401);
  });

  it("rejects supplier sessions on admin-only API routes", async () => {
    const supplierId = `ROLE${Date.now()}`;
    const user = await prisma.user.create({
      data: {
        role: "SUPPLIER",
        supplierId,
        name: "Role Test",
        passwordHash: "not-used",
        active: true,
      },
    });
    try {
      const token = await createSessionToken({
        id: user.id,
        role: "SUPPLIER",
        supplierId,
        name: user.name,
      });
      const request = new Request("http://localhost/api/expenses", {
        headers: { cookie: `${SESSION_COOKIE}=${token}` },
      });
      const response = await protectedHandler(request, context);
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ code: "forbidden" });
    } finally {
      await prisma.user.delete({ where: { id: user.id } });
    }
  });
});
