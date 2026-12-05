import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api";
import { acknowledgeClientPrint, requireClientPrintJob } from "@/lib/print/queue";

const schema = z.object({
  status: z.enum(["PRINTED", "FAILED"]),
  error: z.string().max(500).optional(),
});

export const POST = withAuth(undefined, async (request, context, user) => {
  const { id } = await context.params;
  await requireClientPrintJob(id, user);
  const input = schema.parse(await request.json().catch(() => ({})));
  await acknowledgeClientPrint(id, input.status, input.error);
  return NextResponse.json({ ok: true, status: input.status });
});
