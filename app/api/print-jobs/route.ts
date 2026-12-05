import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { createPrintToken } from "@/lib/print/token";

export const GET = withAuth(["ADMIN"], async (request) => {
  const status = new URL(request.url).searchParams.get("status") || undefined;
  const jobs = await prisma.printJob.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: 300,
    include: { order: { select: { orderNo: true } } },
  });
  return NextResponse.json({
    jobs: jobs.map((job) => ({
      ...job,
      browserUrl: `/print/${job.id}?token=${createPrintToken(job.id)}`,
    })),
  });
});
