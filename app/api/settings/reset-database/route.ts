import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  confirm: z.literal("RESET"),
});

export const POST = withAuth(["ADMIN"], async (request, _context, user) => {
  schema.parse(await request.json().catch(() => ({})));

  await prisma.$transaction([
    prisma.printJob.deleteMany(),
    prisma.order.deleteMany(),
    prisma.expense.deleteMany(),
    prisma.dailyCounter.deleteMany(),
    prisma.financialClose.deleteMany(),
    prisma.auditLog.deleteMany(),
  ]);

  await logAudit({
    action: "DATABASE_RESET",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: "Orders, print jobs, expenses, counters, closings and audit log cleared",
  });

  return NextResponse.json({ ok: true });
});
