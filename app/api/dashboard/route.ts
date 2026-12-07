import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { addShopDays, dateRange, endOfShopDay, formatMoney, shopDate, startOfShopDay } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const GET = withAuth(["ADMIN"], async () => {
  const today = shopDate();
  const week = dateRange("week");
  const month = dateRange("month");

  const todayRange = { gte: startOfShopDay(today), lte: endOfShopDay(today) };
  const weekRange = { gte: startOfShopDay(week.from), lte: endOfShopDay(week.to) };
  const monthRange = { gte: startOfShopDay(month.from), lte: endOfShopDay(month.to) };
  const active = { not: "CANCELLED" };

  const [
    todayOrders,
    todayExpense,
    weekOrders,
    weekExpense,
    monthOrders,
    monthExpense,
    weekTimeline,
    monthItems,
    supplierTotals,
    recentOrders,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: { createdAt: todayRange, status: active },
      _sum: { totalPaise: true },
      _count: true,
    }),
    prisma.expense.aggregate({ where: { date: todayRange }, _sum: { amountPaise: true } }),
    prisma.order.aggregate({
      where: { createdAt: weekRange, status: active },
      _sum: { totalPaise: true },
      _count: true,
    }),
    prisma.expense.aggregate({ where: { date: weekRange }, _sum: { amountPaise: true } }),
    prisma.order.aggregate({
      where: { createdAt: monthRange, status: active },
      _sum: { totalPaise: true },
      _count: true,
    }),
    prisma.expense.aggregate({ where: { date: monthRange }, _sum: { amountPaise: true } }),
    prisma.order.findMany({
      where: { createdAt: weekRange, status: active },
      select: { createdAt: true, totalPaise: true },
    }),
    prisma.orderItem.findMany({
      where: { order: { createdAt: monthRange, status: active } },
      select: { nameSnapshot: true, qty: true, pricePaise: true },
    }),
    prisma.order.groupBy({
      by: ["supplierId"],
      where: { createdAt: monthRange, status: active },
      _sum: { totalPaise: true },
      _count: true,
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        orderNo: true,
        supplierName: true,
        supplierId: true,
        totalPaise: true,
        status: true,
        createdAt: true,
      },
    }),
  ]);

  const summarise = (
    orders: { _sum: { totalPaise: number | null }; _count: number },
    expense: { _sum: { amountPaise: number | null } },
  ) => {
    const salesPaise = orders._sum.totalPaise ?? 0;
    const expensesPaise = expense._sum.amountPaise ?? 0;
    return { salesPaise, expensesPaise, netPaise: salesPaise - expensesPaise, orderCount: orders._count };
  };

  const topItems = new Map<string, { name: string; qty: number; revenuePaise: number }>();
  for (const item of monthItems) {
    const current = topItems.get(item.nameSnapshot) || { name: item.nameSnapshot, qty: 0, revenuePaise: 0 };
    current.qty += item.qty;
    current.revenuePaise += item.qty * item.pricePaise;
    topItems.set(item.nameSnapshot, current);
  }

  const salesByDay = new Map<string, number>();
  const firstDay = addShopDays(today, -6);
  for (let day = firstDay; day <= today; day = addShopDays(day, 1)) salesByDay.set(day, 0);
  for (const order of weekTimeline) {
    const day = shopDate(order.createdAt);
    salesByDay.set(day, (salesByDay.get(day) || 0) + order.totalPaise);
  }

  return NextResponse.json({
    today: summarise(todayOrders, todayExpense),
    week: summarise(weekOrders, weekExpense),
    month: summarise(monthOrders, monthExpense),
    topItems: [...topItems.values()].sort((a, b) => b.qty - a.qty).slice(0, 8),
    salesBySupplier: supplierTotals
      .map((row) => ({ supplierId: row.supplierId, salesPaise: row._sum.totalPaise ?? 0, orderCount: row._count }))
      .sort((a, b) => b.salesPaise - a.salesPaise),
    salesChart: [...salesByDay.entries()].map(([date, sales]) => ({ date, sales, label: formatMoney(sales) })),
    recentOrders: recentOrders.map((order) => ({
      id: order.id,
      orderNo: order.orderNo,
      supplierName: order.supplierName || order.supplierId,
      totalPaise: order.totalPaise,
      status: order.status,
      createdAt: order.createdAt,
    })),
  });
});
