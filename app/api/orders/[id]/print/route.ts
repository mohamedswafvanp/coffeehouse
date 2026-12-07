import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { getOrderForUser } from "@/lib/order-access";
import { prisma } from "@/lib/prisma";
import { buildOrderReceipt } from "@/lib/print/receipt";
import { getPrintConfig, queuePrintJobs } from "@/lib/print/queue";
import { createPrintToken } from "@/lib/print/token";

const schema = z.object({
  kind: z.enum(["KITCHEN", "CASHIER", "BOTH"]).default("BOTH"),
});

export const POST = withAuth(undefined, async (request, context, user) => {
  const { id } = await context.params;
  const input = schema.parse(await request.json().catch(() => ({})));
  const [order, setting, config] = await Promise.all([
    getOrderForUser(id, user),
    prisma.setting.findUnique({ where: { id: "shop" } }),
    getPrintConfig(),
  ]);
  const receipt = buildOrderReceipt(
    order,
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
  const kinds = input.kind === "BOTH" ? (["KITCHEN", "CASHIER"] as const) : ([input.kind] as const);
  const { jobs, results } = await queuePrintJobs(receipt, config, [...kinds]);

  await logAudit({
    action: "ORDER_REPRINT",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${order.orderNo} ${input.kind}`,
  });

  return NextResponse.json({
    printJobs: jobs.map((job) => ({
      id: job.id,
      kind: job.kind,
      status: job.status,
      mode: job.mode,
      browserUrl: `/print/${job.id}?token=${createPrintToken(job.id)}`,
    })),
    printFailures: results.filter((result) => !result.printed && result.status === "FAILED"),
  });
});
