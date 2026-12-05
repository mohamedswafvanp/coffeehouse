import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ApiError, withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { supplierSchema } from "@/lib/validation";

export const PUT = withAuth(["ADMIN"], async (request, context, user) => {
  const { id } = await context.params;
  const input = supplierSchema.partial().parse(await request.json());
  const existing = await prisma.user.findFirst({ where: { id, role: "SUPPLIER" } });
  if (!existing) throw new ApiError(404, "Supplier not found", "not_found");

  const supplierId = input.supplierId?.trim().toUpperCase();
  if (supplierId && supplierId !== existing.supplierId) {
    const duplicate = await prisma.user.findUnique({ where: { supplierId } });
    if (duplicate) throw new ApiError(409, "Supplier ID already exists", "conflict");
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      name: input.name ?? existing.name,
      supplierId: supplierId ?? existing.supplierId,
      phone: input.phone === undefined ? existing.phone : input.phone || null,
      active: input.active ?? existing.active,
      ...(input.password ? { passwordHash: await bcrypt.hash(input.password, 12) } : {}),
    },
  });

  await logAudit({
    action: input.password ? "SUPPLIER_PASSWORD_RESET" : "SUPPLIER_UPDATED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${updated.supplierId} ${updated.name}`,
  });

  return NextResponse.json({
    supplier: {
      id: updated.id,
      supplierId: updated.supplierId,
      name: updated.name,
      phone: updated.phone,
      active: updated.active,
    },
  });
});

export const DELETE = withAuth(["ADMIN"], async (_request, context, user) => {
  const { id } = await context.params;
  const existing = await prisma.user.findFirst({ where: { id, role: "SUPPLIER" } });
  if (!existing) throw new ApiError(404, "Supplier not found", "not_found");
  await prisma.user.delete({ where: { id } });
  await logAudit({
    action: "SUPPLIER_DELETED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${existing.supplierId} ${existing.name}`,
  });
  return NextResponse.json({ ok: true });
});
