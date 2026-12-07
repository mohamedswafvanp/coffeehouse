export default function Loading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-roast-950">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-gold/25 border-t-gold" />
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold/70">Brewing...</p>
    </div>
  );
}
