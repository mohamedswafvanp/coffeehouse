import Image from "next/image";
import clsx from "clsx";
import { Building2, Code2, Instagram, Phone } from "lucide-react";

export const developerInfo = {
  company: "SafBinaries",
  firm: "A small IT firm",
  developer: "Mohamed Swafvan P",
  instagram: "safbinaries",
  phone: "+919847569196",
} as const;

export function DeveloperCredit({ detailed = false }: { detailed?: boolean }) {
  if (!detailed) {
    return (
      <p className="text-xs leading-relaxed text-cream/45">
        Developed by <span className="font-semibold text-cream/70">{developerInfo.developer}</span> · {developerInfo.company} · Instagram @{developerInfo.instagram} · {developerInfo.phone}
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-white p-3">
        <div className="relative h-32 w-full sm:h-40">
          <Image
            src="/safbblogowhitebg.png"
            alt={`${developerInfo.company} logo`}
            fill
            sizes="(max-width: 768px) 100vw, 600px"
            className="object-contain"
          />
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gold">Company</p>
        <div className="space-y-3 text-sm text-cream/70">
          <div className="flex items-center gap-3">
            <Building2 size={18} className="shrink-0 text-gold" />
            <div>
              <p className="font-bold text-cream">{developerInfo.company}</p>
              <p className="text-xs text-cream/50">{developerInfo.firm} · Software design and development</p>
            </div>
          </div>
          <a href={`tel:${developerInfo.phone}`} className="flex items-center gap-3 hover:text-gold">
            <Phone size={18} className="shrink-0 text-gold" />
            {developerInfo.phone}
          </a>
          <a
            href={`https://www.instagram.com/${developerInfo.instagram}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 hover:text-gold"
          >
            <Instagram size={18} className="shrink-0 text-gold" />@{developerInfo.instagram}
          </a>
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gold">Developer</p>
        <div className="flex items-center gap-3 text-sm text-cream/70">
          <Code2 size={18} className="shrink-0 text-gold" />
          <p>
            Developed by <span className="font-semibold text-cream">{developerInfo.developer}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "success";
  size?: "sm" | "md" | "lg";
}) {
  return (
    <button
      {...props}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "px-3 py-1.5 text-xs",
        size === "md" && "px-4 py-2.5 text-sm",
        size === "lg" && "px-5 py-3.5 text-base",
        variant === "primary" && "bg-gold text-roast-950 hover:bg-amber-300",
        variant === "secondary" && "border border-roast-600 bg-roast-800 text-cream hover:bg-roast-700",
        variant === "danger" && "bg-ember text-white hover:bg-red-500",
        variant === "success" && "bg-matcha text-white hover:bg-emerald-500",
        variant === "ghost" && "text-cream/70 hover:bg-roast-800 hover:text-cream",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Panel({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={clsx("rounded-2xl border border-roast-700/70 bg-roast-850/80 shadow-panel", className)}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-4 border-l-4 border-ember pl-3">
      <h1 className="text-xl font-black uppercase tracking-wide text-cream md:text-2xl">{title}</h1>
      {subtitle && <p className="mt-0.5 text-sm text-cream/55">{subtitle}</p>}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
  error,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  error?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-cream/60">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-cream/40">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-red-400">{error}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-roast-600 bg-roast-900 px-3 py-2.5 text-sm text-cream outline-none transition placeholder:text-cream/30 focus:border-gold";

export function Modal({
  open,
  title,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm md:items-center md:p-4">
      <div
        className={clsx(
          "max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-roast-700 bg-roast-850 p-5 shadow-panel md:rounded-2xl",
          wide ? "md:max-w-3xl" : "md:max-w-lg",
        )}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-gold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xl leading-none text-cream/50 hover:bg-roast-800 hover:text-cream"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "good" | "bad" | "warn" }) {
  return (
    <span
      className={clsx(
        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide",
        tone === "neutral" && "bg-roast-700 text-cream/80",
        tone === "good" && "bg-matcha/20 text-emerald-300",
        tone === "bad" && "bg-ember/20 text-red-300",
        tone === "warn" && "bg-gold/20 text-amber-200",
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-roast-600 py-12 text-center">
      <p className="font-semibold text-cream/70">{title}</p>
      {detail && <p className="mt-1 text-sm text-cream/40">{detail}</p>}
    </div>
  );
}

export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={clsx("inline-block animate-spin rounded-full border-2 border-current border-t-transparent", className)}
      style={{ width: size, height: size }}
    />
  );
}

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-cream/60">
      <Spinner size={32} className="text-gold" />
      <p className="text-sm font-semibold">{label}</p>
    </div>
  );
}

export function Toast({ message, tone = "error" }: { message: string; tone?: "error" | "success" }) {
  if (!message) return null;
  return (
    <div
      className={clsx(
        "fixed bottom-24 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl border px-4 py-3 text-center text-sm font-semibold shadow-panel md:bottom-6",
        tone === "error" ? "border-ember bg-roast-900 text-red-300" : "border-matcha bg-roast-900 text-emerald-300",
      )}
    >
      {message}
    </div>
  );
}
