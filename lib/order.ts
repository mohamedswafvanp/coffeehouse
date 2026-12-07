import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { shopDate } from "@/lib/format";

type Db = Prisma.TransactionClient | typeof prisma;

export type NumberSequence = "BILL" | "TOKEN" | "BOTH";

async function increment(client: Db, key: string) {
  const counter = await client.dailyCounter.upsert({
    where: { key },
    update: { value: { increment: 1 } },
    create: { key, value: 1 },
  });
  return counter.value;
}

export function billCounterKey(date = shopDate()) {
  return `BILL:${date}`;
}

export function tokenCounterKey(date = shopDate()) {
  return `TOKEN:${date}`;
}

export async function nextOrderNumber(client: Db = prisma) {
  const key = shopDate();
  const value = await increment(client, key);
  return `${key.replace(/-/g, "")}-${String(value).padStart(4, "0")}`;
}

export async function nextBillNumber(client: Db = prisma) {
  return increment(client, billCounterKey());
}

export async function nextTokenNumber(client: Db = prisma) {
  return increment(client, tokenCounterKey());
}

export async function resetNumberSequences(kind: NumberSequence = "BOTH") {
  const date = shopDate();
  const keys =
    kind === "BOTH"
      ? [billCounterKey(date), tokenCounterKey(date)]
      : [kind === "BILL" ? billCounterKey(date) : tokenCounterKey(date)];
  await prisma.dailyCounter.deleteMany({ where: { key: { in: keys } } });
}
