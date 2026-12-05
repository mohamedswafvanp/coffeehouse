import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { addShopDays, dateRange, endOfShopDay, formatMoney, shopDate, startOfShopDay } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const GET = withAuth(["ADMIN"], async () => {
  const today = shopDate();
  const week = dateRange("week");
  const month = dateRange("month");

  async function stats(from: string, to: string) {
    const [orders, expenseTotal] = await Promise.all([
      prisma.order.findMany({
        where: { createdAt: { gte: startOfShopDay(from), lte: endOfShopDay(to) }, status: { not: "CANCELLED" } },
        include: { items: true },
      }),
      prisma.expense.aggregate({
        where: { date: { gte: startOfShopDay(from), lte: endOfShopDay(to) } },
        _sum: { amountPaise: true },
      }),
    ]);
    const salesPaise = orders.reduce((sum, order) => sum + order.totalPaise, 0);
    const expensesPaise = expenseTotal._sum.amountPaise ?? 0;
    return {
      salesPaise,
      expensesPaise,
      netPaise: salesPaise - expensesPaise,
      orderCount: orders.length,
      orders,
    };
  }

  const [todayStats, weekStats, monthStats] = await Promise.all([
    stats(today, today),
    stats(week.from, week.to),
    stats(month.from, month.to),
  ]);

  const topItems = new Map<string, { name: string; qty: number; revenuePaise: number }>();
  for (const order of monthStats.orders) {
    for (const item of order.items) {
      const current = topItems.get(item.nameSnapshot) || {
        name: item.nameSnapshot,
        qty: 0,
        revenuePaise: 0,
      };
      current.qty += item.qty;
      current.revenuePaise += item.qty * item.pricePaise;
      topItems.set(item.nameSnapshot, current);
    }
  }

  const supplierTotals = new Map<string, { supplierId: string; salesPaise: number; orderCount: number }>();
  for (const order of monthStats.orders) {
    const current = supplierTotals.get(order.supplierId) || {
      supplierId: order.supplierId,
      salesPaise: 0,
      orderCount: 0,
    };
    current.salesPaise += order.totalPaise;
    current.orderCount += 1;
    supplierTotals.set(order.supplierId, current);
  }

  const salesByDay = new Map<string, number>();
  const firstDay = addShopDays(today, -6);
  for (let day = firstDay; day <= today; day = addShopDays(day, 1)) salesByDay.set(day, 0);
  for (const order of weekStats.orders) {
    const day = shopDate(order.createdAt);
    salesByDay.set(day, (salesByDay.get(day) || 0) + order.totalPaise);
  }

  const recentOrders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 8,
    include: { items: true },
  });

  const summary = (value: typeof todayStats) => ({
    salesPaise: value.salesPaise,
    expensesPaise: value.expensesPaise,
    netPaise: value.netPaise,
    orderCount: value.orderCount,
  });

  return NextResponse.json({
    today: summary(todayStats),
    week: summary(weekStats),
    month: summary(monthStats),
    topItems: [...topItems.values()].sort((a, b) => b.qty - a.qty).slice(0, 8),
    salesBySupplier: [...supplierTotals.values()].sort((a, b) => b.salesPaise - a.salesPaise),
    salesChart: [...salesByDay.entries()].map(([date, paise]) => ({ date, sales: paise, label: formatMoney(paise) })),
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
