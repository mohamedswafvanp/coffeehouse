import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { retryPrintJob } from "@/lib/print/queue";

export const POST = withAuth(["ADMIN"], async (_request, context, user) => {
  const { id } = await context.params;
  const result = await retryPrintJob(id);
  await logAudit({
    action: "PRINT_JOB_RETRY",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${id} ${result.status}`,
  });
  return NextResponse.json({ result });
});
