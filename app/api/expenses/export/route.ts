import { NextResponse } from "next/server";
import { ApiError, withAuth } from "@/lib/api";
import { endOfShopDay, formatMoney, shopDate, shopDateTime, startOfShopDay } from "@/lib/format";
import { toCsv, toPdf } from "@/lib/export";
import { prisma } from "@/lib/prisma";

export const GET = withAuth(["ADMIN"], async (request) => {
  const params = new URL(request.url).searchParams;
  const from = params.get("from") || `${shopDate().slice(0, 7)}-01`;
  const to = params.get("to") || shopDate();
  const format = params.get("format") === "pdf" ? "pdf" : "csv";
  const category = params.get("category") || undefined;

  const expenses = await prisma.expense.findMany({
    where: {
      date: { gte: startOfShopDay(from), lte: endOfShopDay(to) },
      ...(category ? { category } : {}),
    },
    orderBy: { date: "desc" },
  });

  const headers = ["Date", "Category", "Amount", "Payment Method", "Note"];
  const rows = expenses.map((expense) => [
    shopDateTime(expense.date),
    expense.category,
    formatMoney(expense.amountPaise),
    expense.paymentMethod,
    expense.note || "",
  ]);

  if (format === "pdf") {
    const bytes = await toPdf(`Expense Report ${from} to ${to}`, headers, rows);
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="expenses-${from}-to-${to}.pdf"`,
      },
    });
  }

  return new NextResponse(toCsv(headers, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="expenses-${from}-to-${to}.csv"`,
    },
  });
});
