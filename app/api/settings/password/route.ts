import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { passwordSchema } from "@/lib/validation";

export const PUT = withAuth(["ADMIN"], async (request, _context, user) => {
  const input = passwordSchema.parse(await request.json());
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (!admin || !(await bcrypt.compare(input.currentPassword, admin.passwordHash))) {
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
  }
  await prisma.user.update({
    where: { id: admin.id },
    data: { passwordHash: await bcrypt.hash(input.newPassword, 12) },
  });
  await logAudit({
    action: "ADMIN_PASSWORD_CHANGED",
    actorId: user.id,
    actorName: user.name,
    role: user.role,
  });
  return NextResponse.json({ ok: true });
});
