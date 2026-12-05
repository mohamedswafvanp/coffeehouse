import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const schema = z.object({ reason: z.string().trim().min(3).max(300) });

export const POST = withAuth(["ADMIN"], async (request, context, user) => {
  const { id } = await context.params;
  const { reason } = schema.parse(await request.json());
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (order.status === "CANCELLED") {
    return NextResponse.json({ error: "Order is already cancelled" }, { status: 400 });
  }

  const updated = await prisma.order.update({
    where: { id },
    data: { status: "CANCELLED", cancellationReason: reason, cancelledAt: new Date() },
  });
  await logAudit({
    action: "ORDER_CANCELLED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${order.orderNo}: ${reason}`,
  });
  return NextResponse.json({ order: updated });
});
