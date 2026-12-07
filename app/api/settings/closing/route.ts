import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { shopDate } from "@/lib/format";
import { resetNumberSequences } from "@/lib/order";
import { prisma } from "@/lib/prisma";

function financialYearStart(now: Date) {
  const [year, month] = shopDate(now).split("-").map(Number);
  const fyYear = month >= 4 ? year : year - 1;
  return new Date(`${fyYear}-04-01T00:00:00+05:30`);
}

async function summarise(periodStart: Date, periodEnd: Date) {
  const [orders, expenses] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: periodStart, lte: periodEnd }, status: { not: "CANCELLED" } },
      select: { totalPaise: true },
    }),
    prisma.expense.aggregate({
      where: { date: { gte: periodStart, lte: periodEnd } },
      _sum: { amountPaise: true },
    }),
  ]);
  const salesPaise = orders.reduce((sum, order) => sum + order.totalPaise, 0);
  const expensePaise = expenses._sum.amountPaise ?? 0;
  return {
    orderCount: orders.length,
    salesPaise,
    expensePaise,
    profitPaise: salesPaise - expensePaise,
  };
}

export const GET = withAuth(["ADMIN"], async () => {
  const [lastClose, closes] = await Promise.all([
    prisma.financialClose.findFirst({ orderBy: { closedAt: "desc" } }),
    prisma.financialClose.findMany({ orderBy: { closedAt: "desc" }, take: 24 }),
  ]);
  const periodEnd = new Date();
  const periodStart = lastClose?.closedAt ?? financialYearStart(periodEnd);
  const summary = await summarise(periodStart, periodEnd);
  return NextResponse.json({
    preview: {
      periodStart: periodStart.toISOString(),
      periodEnd: periodEnd.toISOString(),
      ...summary,
    },
    lastClose,
    closes,
  });
});

const closeSchema = z.object({
  note: z.string().trim().max(500).optional().nullable(),
  resetNumbers: z.boolean().optional(),
});

export const POST = withAuth(["ADMIN"], async (request, _context, user) => {
  const input = closeSchema.parse(await request.json().catch(() => ({})));
  const lastClose = await prisma.financialClose.findFirst({ orderBy: { closedAt: "desc" } });
  const periodEnd = new Date();
  const periodStart = lastClose?.closedAt ?? financialYearStart(periodEnd);
  const summary = await summarise(periodStart, periodEnd);

  const close = await prisma.financialClose.create({
    data: {
      closedAt: periodEnd,
      periodStart,
      orderCount: summary.orderCount,
      salesPaise: summary.salesPaise,
      expensePaise: summary.expensePaise,
      profitPaise: summary.profitPaise,
      closedBy: user.name,
      note: input.note || null,
    },
  });

  if (input.resetNumbers) await resetNumberSequences("BOTH");

  await logAudit({
    action: "FINANCIAL_YEAR_CLOSED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${periodStart.toISOString()} to ${periodEnd.toISOString()}, sales ${summary.salesPaise} paise`,
  });

  return NextResponse.json({ close });
});
