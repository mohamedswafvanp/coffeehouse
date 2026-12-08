import Link from "next/link";

export const metadata = {
  title: "Offline | COFFEE HOUSE",
};

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-gold/40 text-2xl font-black text-gold">
        CH
      </div>
      <h1 className="text-xl font-black tracking-wide">You are offline</h1>
      <p className="max-w-xs text-sm text-cream/60">
        The connection dropped. Reconnect to the internet and try again — your session is safe.
      </p>
      <Link
        href="/"
        className="rounded-xl bg-gold px-4 py-2 text-sm font-bold text-roast-950 hover:opacity-90"
      >
        Retry
      </Link>
    </main>
  );
}
