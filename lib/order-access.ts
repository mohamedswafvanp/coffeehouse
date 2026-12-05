import { ApiError, type AuthUser } from "@/lib/api";
import { shopDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export async function getOrderForUser(orderId: string, user: AuthUser) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, printJobs: { orderBy: { createdAt: "desc" } } },
  });
  if (!order) throw new ApiError(404, "Order not found", "not_found");
  if (user.role === "SUPPLIER") {
    if (order.supplierId !== user.supplierId) throw new ApiError(403, "Access denied", "forbidden");
    if (shopDate(order.createdAt) !== shopDate()) {
      throw new ApiError(403, "Only today's orders can be viewed", "forbidden");
    }
  }
  return order;
}
