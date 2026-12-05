import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { supplierSchema } from "@/lib/validation";

export const GET = withAuth(["ADMIN"], async () => {
  const [suppliers, grouped] = await Promise.all([
    prisma.user.findMany({
      where: { role: "SUPPLIER" },
      orderBy: { name: "asc" },
      select: { id: true, supplierId: true, name: true, phone: true, active: true, createdAt: true },
    }),
    prisma.order.groupBy({
      by: ["supplierId"],
      where: { status: { not: "CANCELLED" } },
      _count: { _all: true },
      _sum: { totalPaise: true },
    }),
  ]);

  const stats = new Map(grouped.map((row) => [row.supplierId, row]));
  return NextResponse.json({
    suppliers: suppliers.map((supplier) => {
      const row = stats.get(supplier.supplierId || "");
      return {
        ...supplier,
        orderCount: row?._count._all ?? 0,
        salesPaise: row?._sum.totalPaise ?? 0,
      };
    }),
  });
});

export const POST = withAuth(["ADMIN"], async (request, _context, user) => {
  const input = supplierSchema.parse(await request.json());
  if (!input.password) {
    return NextResponse.json({ error: "Password is required for a new supplier" }, { status: 400 });
  }
  const supplierId = input.supplierId.trim().toUpperCase();
  const supplier = await prisma.user.create({
    data: {
      role: "SUPPLIER",
      supplierId,
      name: input.name,
      phone: input.phone || null,
      passwordHash: await bcrypt.hash(input.password, 12),
      active: input.active ?? true,
    },
  });
  await logAudit({
    action: "SUPPLIER_CREATED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${supplierId} ${input.name}`,
  });
  return NextResponse.json({ supplier: { id: supplier.id, supplierId: supplier.supplierId, name: supplier.name } });
});
