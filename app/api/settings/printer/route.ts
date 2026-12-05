import { NextResponse } from "next/server";
import { ApiError, withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { validPrinterHost } from "@/lib/print/network";
import { prisma } from "@/lib/prisma";
import { printerSchema } from "@/lib/validation";

export const GET = withAuth(["ADMIN"], async () => {
  const printer = await prisma.printerConfig.findUnique({ where: { id: "printers" } });
  return NextResponse.json({ printer });
});

export const PUT = withAuth(["ADMIN"], async (request, _context, user) => {
  const input = printerSchema.parse(await request.json());
  for (const host of [input.kitchenIp, input.cashierIp]) {
    if (host && !validPrinterHost(host)) {
      throw new ApiError(400, `Invalid printer address: ${host}`, "validation_error");
    }
  }
  const printer = await prisma.printerConfig.update({
    where: { id: "printers" },
    data: {
      mode: input.mode,
      kitchenIp: input.kitchenIp || null,
      cashierIp: input.cashierIp || null,
      port: input.port,
      kitchenDrawerKick: input.kitchenDrawerKick ?? false,
      cashierDrawerKick: input.cashierDrawerKick ?? true,
    },
  });
  await logAudit({
    action: "PRINTER_SETTINGS_UPDATED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `${input.mode} port ${input.port}`,
  });
  return NextResponse.json({ printer });
});
