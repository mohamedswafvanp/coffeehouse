import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <ShieldAlert size={48} className="mb-4 text-ember" />
      <h1 className="text-2xl font-black">Access denied</h1>
      <p className="mt-2 max-w-md text-sm text-cream/55">
        Your role does not have permission to view this area.
      </p>
      <Link href="/supplier" className="mt-6 rounded-xl bg-gold px-5 py-3 font-bold text-roast-950">
        Back to Take Order
      </Link>
    </main>
  );
}
