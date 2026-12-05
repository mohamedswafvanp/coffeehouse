import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validation";

export const PUT = withAuth(["ADMIN"], async (request, context, user) => {
  const { id } = await context.params;
  const input = categorySchema.partial().parse(await request.json());
  const category = await prisma.category.update({
    where: { id },
    data: {
      name: input.name,
      sortOrder: input.sortOrder,
      active: input.active,
    },
  });
  await logAudit({
    action: "CATEGORY_UPDATED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: category.name,
  });
  return NextResponse.json({ category });
});

export const DELETE = withAuth(["ADMIN"], async (_request, context, user) => {
  const { id } = await context.params;
  const category = await prisma.category.findUnique({ where: { id } });
  if (!category) return NextResponse.json({ error: "Category not found" }, { status: 404 });
  await prisma.category.delete({ where: { id } });
  await logAudit({
    action: "CATEGORY_DELETED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: category.name,
  });
  return NextResponse.json({ ok: true });
});
