import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { rupeesToPaise } from "@/lib/money";
import { menuItemSchema } from "@/lib/validation";

export const PUT = withAuth(["ADMIN"], async (request, context, user) => {
  const { id } = await context.params;
  const input = menuItemSchema.partial().parse(await request.json());
  const existing = await prisma.menuItem.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Menu item not found" }, { status: 404 });

  const pricePaise = input.price === undefined ? existing.pricePaise : rupeesToPaise(input.price);
  const item = await prisma.menuItem.update({
    where: { id },
    data: {
      name: input.name ?? existing.name,
      categoryId: input.categoryId ?? existing.categoryId,
      pricePaise,
      active: input.active ?? existing.active,
    },
  });

  if (pricePaise !== existing.pricePaise) {
    await logAudit({
      action: "MENU_PRICE_CHANGED",
      actorId: user.id,
      actorName: user.name,
      role: user.role,
      details: `${item.name}: ${existing.pricePaise} -> ${pricePaise} paise`,
    });
  } else {
    await logAudit({
      action: "MENU_ITEM_UPDATED",
      actorId: user.id,
      actorName: user.name,
      role: user.role,
      details: item.name,
    });
  }
  return NextResponse.json({ item });
});

export const DELETE = withAuth(["ADMIN"], async (_request, context, user) => {
  const { id } = await context.params;
  const item = await prisma.menuItem.findUnique({ where: { id } });
  if (!item) return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
  await prisma.menuItem.delete({ where: { id } });
  await logAudit({
    action: "MENU_ITEM_DELETED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: item.name,
  });
  return NextResponse.json({ ok: true });
});
