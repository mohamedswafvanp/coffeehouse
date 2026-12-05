import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { startOfShopDay } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { rupeesToPaise } from "@/lib/money";
import { expenseSchema } from "@/lib/validation";

export const PUT = withAuth(["ADMIN"], async (request, context, user) => {
  const { id } = await context.params;
  const input = expenseSchema.parse(await request.json());
  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

  const expense = await prisma.expense.update({
    where: { id },
    data: {
      date: startOfShopDay(input.date),
      category: input.category,
      amountPaise: rupeesToPaise(input.amount),
      paymentMethod: input.paymentMethod,
      note: input.note || null,
      receiptPath: input.receiptPath || null,
    },
  });
  await logAudit({
    action: "EXPENSE_UPDATED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${id} ${input.category} ${input.amount}`,
  });
  return NextResponse.json({ expense });
});

export const DELETE = withAuth(["ADMIN"], async (_request, context, user) => {
  const { id } = await context.params;
  await prisma.expense.delete({ where: { id } });
  await logAudit({
    action: "EXPENSE_DELETED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: id,
  });
  return NextResponse.json({ ok: true });
});
