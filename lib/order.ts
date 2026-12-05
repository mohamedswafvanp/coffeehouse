import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { shopDate } from "@/lib/format";

export async function nextOrderNumber(client: Prisma.TransactionClient | typeof prisma = prisma) {
  const key = shopDate();
  const counter = await client.dailyCounter.upsert({
    where: { key },
    update: { value: { increment: 1 } },
    create: { key, value: 1 },
  });
  return `${key.replace(/-/g, "")}-${String(counter.value).padStart(4, "0")}`;
}
