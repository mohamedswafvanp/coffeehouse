import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const GET = withAuth(undefined, async (request) => {
  const categoryId = new URL(request.url).searchParams.get("categoryId") || undefined;
  const [categories, setting] = await Promise.all([
    prisma.category.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      include: {
        items: {
          where: { active: true, ...(categoryId ? { categoryId } : {}) },
          orderBy: { name: "asc" },
        },
      },
    }),
    prisma.setting.findUnique({ where: { id: "shop" } }),
  ]);

  return NextResponse.json({
    categories,
    taxPercent: setting?.taxPercent ?? 0,
    shopName: setting?.shopName ?? "COFFEE HOUSE",
  });
});
