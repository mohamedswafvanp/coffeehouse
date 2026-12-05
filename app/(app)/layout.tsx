import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { SESSION_COOKIE } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { verifySessionToken } from "@/lib/session";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({ where: { id: session.sub } });
  if (!user || !user.active) redirect("/login");

  const setting = await prisma.setting.findUnique({ where: { id: "shop" } });

  return (
    <AppShell
      user={{ name: user.name, role: user.role === "ADMIN" ? "ADMIN" : "SUPPLIER", supplierId: user.supplierId }}
      shopName={setting?.shopName || "COFFEE HOUSE"}
    >
      {children}
    </AppShell>
  );
}
