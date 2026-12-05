import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { jobBufferBase64, requireClientPrintJob } from "@/lib/print/queue";

export const GET = withAuth(undefined, async (_request, context, user) => {
  const { id } = await context.params;
  const job = await requireClientPrintJob(id, user);
  return NextResponse.json({
    id: job.id,
    kind: job.kind,
    mode: job.mode,
    base64: await jobBufferBase64(job),
  });
});
