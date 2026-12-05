import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";

export const GET = withAuth(undefined, async (_request, _context, user) => NextResponse.json({ user }));
