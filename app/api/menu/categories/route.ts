import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validation";

export const GET = withAuth(["ADMIN"], async () => {
  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { items: true } } },
  });
  return NextResponse.json({ categories });
});

export const POST = withAuth(["ADMIN"], async (request, _context, user) => {
  const input = categorySchema.parse(await request.json());
  const category = await prisma.category.create({
    data: {
      name: input.name,
      sortOrder: input.sortOrder ?? 0,
      active: input.active ?? true,
    },
  });
  await logAudit({
    action: "CATEGORY_CREATED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: input.name,
  });
  return NextResponse.json({ category });
});
