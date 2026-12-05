import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { endOfShopDay, shopDate, startOfShopDay } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { rupeesToPaise } from "@/lib/money";
import { EXPENSE_CATEGORIES, expenseSchema } from "@/lib/validation";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export const GET = withAuth(["ADMIN"], async (request) => {
  const params = new URL(request.url).searchParams;
  const from = params.get("from") || `${shopDate().slice(0, 7)}-01`;
  const to = params.get("to") || shopDate();
  const category = params.get("category") || undefined;
  if (!datePattern.test(from) || !datePattern.test(to)) {
    return NextResponse.json({ error: "Invalid date range" }, { status: 400 });
  }

  const where = {
    date: { gte: startOfShopDay(from), lte: endOfShopDay(to) },
    ...(category && (EXPENSE_CATEGORIES as readonly string[]).includes(category) ? { category } : {}),
  };
  const [expenses, aggregate] = await Promise.all([
    prisma.expense.findMany({ where, orderBy: { date: "desc" }, take: 2000 }),
    prisma.expense.aggregate({ where, _sum: { amountPaise: true }, _count: { _all: true } }),
  ]);

  return NextResponse.json({
    expenses,
    totalPaise: aggregate._sum.amountPaise ?? 0,
    count: aggregate._count._all,
  });
});

export const POST = withAuth(["ADMIN"], async (request, _context, user) => {
  const input = expenseSchema.parse(await request.json());
  const expense = await prisma.expense.create({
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
    action: "EXPENSE_CREATED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${input.category} ${input.amount}`,
  });
  return NextResponse.json({ expense });
});
