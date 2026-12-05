import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { settingsSchema } from "@/lib/validation";

export const GET = withAuth(["ADMIN"], async () => {
  const [setting, printer] = await Promise.all([
    prisma.setting.findUnique({ where: { id: "shop" } }),
    prisma.printerConfig.findUnique({ where: { id: "printers" } }),
  ]);
  return NextResponse.json({ setting, printer });
});

export const PUT = withAuth(["ADMIN"], async (request, _context, user) => {
  const input = settingsSchema.parse(await request.json());
  const setting = await prisma.setting.update({
    where: { id: "shop" },
    data: {
      shopName: input.shopName,
      tagline: input.tagline || "",
      address: input.address,
      branches: input.branches || "",
      phone: input.phone || null,
      gstin: input.gstin || null,
      footer: input.footer || "Thank you! Visit again",
      taxPercent: input.taxPercent,
      autoPrint: input.autoPrint ?? true,
    },
  });
  await logAudit({
    action: "SETTINGS_UPDATED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
    details: `tax ${input.taxPercent}%`,
  });
  return NextResponse.json({ setting });
});
