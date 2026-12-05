import { NextResponse } from "next/server";
import { withCronSecret } from "@/lib/api";
import { markDueJobsPending } from "@/lib/print/queue";

export const POST = withCronSecret(async () => {
  await markDueJobsPending();
  return NextResponse.json({ ok: true });
});
