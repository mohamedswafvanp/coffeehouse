import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { dateRange, endOfShopDay, formatMoney, shopDate, shopDateTime, startOfShopDay } from "@/lib/format";
import { toCsv, toPdf } from "@/lib/export";
import { prisma } from "@/lib/prisma";
import { reportQuerySchema } from "@/lib/validation";

export const GET = withAuth(["ADMIN"], async (request) => {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const input = reportQuerySchema.parse(params);
  const preset = input.preset || "today";
  const range =
    preset === "custom" && input.from && input.to
      ? { from: input.from, to: input.to }
      : dateRange(preset === "custom" ? "today" : preset);

  const [orders, expenses] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: startOfShopDay(range.from), lte: endOfShopDay(range.to) } },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.expense.findMany({
      where: { date: { gte: startOfShopDay(range.from), lte: endOfShopDay(range.to) } },
      orderBy: { date: "desc" },
    }),
  ]);

  const activeOrders = orders.filter((order) => order.status !== "CANCELLED");
  const salesPaise = activeOrders.reduce((sum, order) => sum + order.totalPaise, 0);
  const expensesPaise = expenses.reduce((sum, expense) => sum + expense.amountPaise, 0);
  const summary = {
    from: range.from,
    to: range.to,
    orderCount: activeOrders.length,
    salesPaise,
    expensesPaise,
    netPaise: salesPaise - expensesPaise,
  };

  const salesRows = orders.map((order) => [
    shopDateTime(order.createdAt),
    order.orderNo,
    order.supplierName || order.supplierId,
    order.type === "TAKEAWAY" ? "Takeaway" : `Table ${order.tableNo || "-"}`,
    order.items.map((item) => `${item.qty}x ${item.nameSnapshot}`).join("; "),
    formatMoney(order.subtotalPaise),
    formatMoney(order.taxPaise),
    formatMoney(order.totalPaise),
    order.status,
  ]);
  const expenseRows = expenses.map((expense) => [
    shopDateTime(expense.date),
    expense.category,
    expense.paymentMethod,
    formatMoney(expense.amountPaise),
    expense.note || "",
  ]);

  const format = input.format || "json";
  const type = input.type || "all";
  if (format !== "json") {
    const headers =
      type === "sales"
        ? ["Date", "Order No", "Supplier", "Mode", "Items", "Subtotal", "Tax", "Total", "Status"]
        : type === "expenses"
          ? ["Date", "Category", "Payment", "Amount", "Note"]
          : ["Type", "Date", "Description", "Supplier/Category", "Details", "Subtotal", "Tax", "Amount", "Status"];

    const rows =
      type === "sales"
        ? salesRows
        : type === "expenses"
          ? expenseRows
          : [
              ...salesRows.map((row) => ["SALE", ...row]),
              ...expenseRows.map((row) => ["EXPENSE", row[0], row[3], row[1], row[4], "", "", row[2], ""]),
            ];

    const filename = `coffee-house-${type}-${range.from}-to-${range.to}`;
    if (format === "pdf") {
      const bytes = await toPdf(`${type.toUpperCase()} REPORT ${range.from} to ${range.to}`, headers, rows);
      return new NextResponse(bytes, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}.pdf"`,
        },
      });
    }
    return new NextResponse(toCsv(headers, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}.csv"`,
      },
    });
  }

  return NextResponse.json({
    summary,
    orders,
    expenses,
    today: shopDate(),
  });
});
