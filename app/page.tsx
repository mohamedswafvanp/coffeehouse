import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "@/lib/env";
import { verifySessionToken } from "@/lib/session";

export default async function Home() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);
  redirect(session?.role === "ADMIN" ? "/dashboard" : session ? "/supplier" : "/login");
}
