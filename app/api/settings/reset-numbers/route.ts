import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { resetNumberSequences } from "@/lib/order";

const schema = z.object({
  kind: z.enum(["BILL", "TOKEN", "BOTH"]).default("BOTH"),
});

export const POST = withAuth(["ADMIN"], async (request, _context, user) => {
  const input = schema.parse(await request.json().catch(() => ({})));
  await resetNumberSequences(input.kind);
  await logAudit({
    action: "NUMBER_SEQUENCE_RESET",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: input.kind,
  });
  return NextResponse.json({ ok: true, kind: input.kind });
});
