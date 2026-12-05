import { NextResponse } from "next/server";
import { z } from "zod";
import { withAgentKey } from "@/lib/api";
import { jobBufferBase64 } from "@/lib/print/queue";
import { prisma } from "@/lib/prisma";

const schema = z.object({ agentId: z.string().min(1).max(100) });

export const POST = withAgentKey(async (request, context) => {
  const { id } = await context.params;
  const { agentId } = schema.parse(await request.json());
  const updated = await prisma.printJob.updateMany({
    where: { id, status: "PENDING", OR: [{ claimedBy: null }, { claimedBy: agentId }] },
    data: { claimedBy: agentId, claimedAt: new Date(), attempts: { increment: 1 } },
  });
  if (updated.count === 0) return NextResponse.json({ claimed: false }, { status: 409 });
  const job = await prisma.printJob.findUnique({ where: { id } });
  if (!job) return NextResponse.json({ claimed: false }, { status: 404 });
  return NextResponse.json({
    claimed: true,
    job: {
      id: job.id,
      kind: job.kind,
      mode: job.mode,
      printerIp: job.printerIp,
      attempts: job.attempts,
      bytesBase64: await jobBufferBase64(job),
    },
  });
});
