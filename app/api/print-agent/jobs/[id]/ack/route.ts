import { NextResponse } from "next/server";
import { z } from "zod";
import { withAgentKey } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  agentId: z.string().min(1).max(100),
  status: z.enum(["PRINTED", "FAILED"]),
  error: z.string().max(500).optional(),
});

export const POST = withAgentKey(async (request, context) => {
  const { id } = await context.params;
  const input = schema.parse(await request.json());
  const job = await prisma.printJob.findUnique({ where: { id } });
  if (!job || job.claimedBy !== input.agentId) {
    return NextResponse.json({ error: "Job is not claimed by this agent" }, { status: 409 });
  }

  const updated = await prisma.printJob.update({
    where: { id },
    data:
      input.status === "PRINTED"
        ? { status: "PRINTED", printedAt: new Date(), lastError: null, claimedBy: null, claimedAt: null, nextRetryAt: null }
        : {
            status: "FAILED",
            lastError: input.error || "Print failed",
            nextRetryAt: new Date(Date.now() + 60 * 1000),
            claimedBy: null,
            claimedAt: null,
          },
  });
  return NextResponse.json({ job: { id: updated.id, status: updated.status } });
});
