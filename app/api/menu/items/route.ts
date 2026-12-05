import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { rupeesToPaise } from "@/lib/money";
import { menuItemSchema } from "@/lib/validation";

export const GET = withAuth(["ADMIN"], async (request) => {
  const categoryId = new URL(request.url).searchParams.get("categoryId") || undefined;
  const items = await prisma.menuItem.findMany({
    where: categoryId ? { categoryId } : undefined,
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
    include: { category: { select: { name: true } } },
  });
  return NextResponse.json({ items });
});

export const POST = withAuth(["ADMIN"], async (request, _context, user) => {
  const input = menuItemSchema.parse(await request.json());
  const item = await prisma.menuItem.create({
    data: {
      name: input.name,
      categoryId: input.categoryId,
      pricePaise: rupeesToPaise(input.price),
      active: input.active ?? true,
    },
  });
  await logAudit({
    action: "MENU_ITEM_CREATED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${input.name} ${input.price}`,
  });
  return NextResponse.json({ item });
});
