import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { getOrderForUser } from "@/lib/order-access";

export const GET = withAuth(undefined, async (_request, context, user) => {
  const { id } = await context.params;
  const order = await getOrderForUser(id, user);
  return NextResponse.json({ order });
});
