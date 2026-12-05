import { NextResponse } from "next/server";
import { withAgentKey } from "@/lib/api";
import { jobBufferBase64, markDueJobsPending } from "@/lib/print/queue";
import { prisma } from "@/lib/prisma";

export const GET = withAgentKey(async () => {
  await markDueJobsPending();
  const jobs = await prisma.printJob.findMany({
    where: { status: "PENDING", mode: "NETWORK" },
    orderBy: { createdAt: "asc" },
    take: 10,
  });
  const result = [];
  for (const job of jobs) {
    result.push({
      id: job.id,
      kind: job.kind,
      mode: job.mode,
      printerIp: job.printerIp,
      attempts: job.attempts,
      createdAt: job.createdAt,
      bytesBase64: await jobBufferBase64(job),
    });
  }
  return NextResponse.json({ jobs: result });
});
