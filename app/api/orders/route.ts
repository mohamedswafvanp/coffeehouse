import { NextResponse } from "next/server";
import { ApiError, withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { endOfShopDay, shopDate, startOfShopDay } from "@/lib/format";
import { calculateTotals } from "@/lib/money";
import { nextOrderNumber } from "@/lib/order";
import { prisma } from "@/lib/prisma";
import { buildOrderReceipt } from "@/lib/print/receipt";
import { getPrintConfig, queuePrintJobs } from "@/lib/print/queue";
import { createPrintToken } from "@/lib/print/token";
import { createOrderSchema } from "@/lib/validation";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export const GET = withAuth(undefined, async (request, _context, user) => {
  const params = new URL(request.url).searchParams;
  let from = params.get("from") || shopDate();
  let to = params.get("to") || from;
  let supplierId = params.get("supplierId") || undefined;
  const status = params.get("status") || undefined;

  if (!datePattern.test(from) || !datePattern.test(to)) {
    throw new ApiError(400, "Invalid date range", "validation_error");
  }
  if (user.role === "SUPPLIER") {
    from = shopDate();
    to = shopDate();
    supplierId = user.supplierId || "__none__";
  }

  const orders = await prisma.order.findMany({
    where: {
      createdAt: { gte: startOfShopDay(from), lte: endOfShopDay(to) },
      ...(supplierId && supplierId !== "all" ? { supplierId } : {}),
      ...(status ? { status } : {}),
    },
    include: { items: true, printJobs: { orderBy: { createdAt: "desc" } } },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });

  return NextResponse.json({ orders });
});

export const POST = withAuth(undefined, async (request, _context, user) => {
  const input = createOrderSchema.parse(await request.json());
  if (input.type === "DINE_IN" && !input.tableNo?.trim()) {
    throw new ApiError(400, "Table number is required for dine-in orders", "validation_error");
  }

  const setting = await prisma.setting.findUnique({ where: { id: "shop" } });
  const ids = [...new Set(input.items.map((item) => item.menuItemId))];
  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: ids }, active: true },
    select: { id: true, name: true, pricePaise: true },
  });
  if (menuItems.length !== ids.length) {
    throw new ApiError(400, "One or more menu items are unavailable", "validation_error");
  }
  const menuMap = new Map(menuItems.map((item) => [item.id, item]));

  const snapshots = input.items.map((item) => {
    const menuItem = menuMap.get(item.menuItemId)!;
    return {
      menuItemId: menuItem.id,
      nameSnapshot: menuItem.name,
      pricePaise: menuItem.pricePaise,
      qty: item.qty,
      note: item.note || null,
    };
  });
  const totals = calculateTotals(snapshots, setting?.taxPercent ?? 0);

  const order = await prisma.$transaction(async (tx) => {
    const orderNo = await nextOrderNumber(tx);
    return tx.order.create({
      data: {
        orderNo,
        supplierId: user.supplierId || "ADMIN",
        supplierName: user.name,
        tableNo: input.type === "DINE_IN" ? input.tableNo!.trim() : null,
        type: input.type,
        status: "PLACED",
        subtotalPaise: totals.subtotalPaise,
        taxPaise: totals.taxPaise,
        totalPaise: totals.totalPaise,
        note: input.note || null,
        items: { create: snapshots },
      },
      include: { items: true },
    });
  });

  const receipt = buildOrderReceipt(
    { ...order, createdAt: order.createdAt.toISOString() },
    setting || {
      shopName: "COFFEE HOUSE",
      tagline: "Imagination and Inspiration",
      address: "Puzhal-Ambattur Road, Surappettu - 600 066",
      branches: "Potheri, Rathinamangalam, Thailavaram",
      phone: null,
      gstin: null,
      footer: "Thank you! Visit again",
      taxPercent: 0,
    },
    "KITCHEN",
  );

  const config = await getPrintConfig();
  const kinds =
    input.print === false ? ([] as ("KITCHEN" | "CASHIER")[]) : (["KITCHEN", "CASHIER"] as ("KITCHEN" | "CASHIER")[]);
  const { jobs, results } = await queuePrintJobs(receipt, config, kinds);
  const printJobs = jobs.map((job) => ({
    id: job.id,
    kind: job.kind,
    status: job.status,
    mode: job.mode,
    browserUrl: `/print/${job.id}?token=${createPrintToken(job.id)}`,
  }));

  await logAudit({
    action: "ORDER_CREATED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${order.orderNo} total ${totals.totalPaise} paise`,
  });

  const printFailures = results.filter((result) => !result.printed && result.status === "FAILED");
  return NextResponse.json({
    order: { ...order, printJobs },
    printJobs,
    printFailures,
    browserPrintRequired: config.mode === "BROWSER",
  });
});
