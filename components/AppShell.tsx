"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Building2,
  ClipboardList,
  Coffee,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  ReceiptText,
  Settings,
  ShoppingBag,
  UsersRound,
  UtensilsCrossed,
  WalletCards,
  X,
} from "lucide-react";
import clsx from "clsx";
import { apiFetch } from "@/lib/client";
import type { Role } from "@/lib/session";
import { DeveloperCredit } from "@/components/ui";
import { InstallApp } from "@/components/Pwa";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ size?: number }> };

const adminNav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/supplier", label: "Take Order", icon: ShoppingBag },
  { href: "/orders", label: "All Orders", icon: ClipboardList },
  { href: "/expenses", label: "Expenses", icon: WalletCards },
  { href: "/suppliers", label: "Suppliers", icon: UsersRound },
  { href: "/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/reports", label: "Reports", icon: FileBarChart },
  { href: "/print-jobs", label: "Print Queue", icon: ReceiptText },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/developer", label: "Developer Info", icon: Building2 },
];

const supplierNav: NavItem[] = [
  { href: "/supplier", label: "Take Order", icon: ShoppingBag },
  { href: "/supplier/orders", label: "My Orders", icon: ClipboardList },
  { href: "/supplier/printers", label: "Printers", icon: Printer },
  { href: "/developer", label: "Developer Info", icon: Building2 },
];

export function AppShell({
  user,
  shopName,
  children,
}: {
  user: { name: string; role: Role; supplierId: string | null };
  shopName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const nav = user.role === "ADMIN" ? adminNav : supplierNav;

  async function logout() {
    setLoggingOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  }

  const links = (
    <nav className="space-y-1">
      {nav.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={clsx(
              "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition",
              active
                ? "bg-gold text-roast-950"
                : "text-cream/60 hover:bg-roast-800 hover:text-cream",
            )}
          >
            <Icon size={18} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-roast-700 bg-roast-950/80 p-4 md:flex">
        <div className="mb-6 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-gold/40 text-gold">
            <Coffee size={22} />
          </div>
          <div>
            <p className="text-sm font-black tracking-wide">{shopName}</p>
            <p className="text-[10px] uppercase tracking-wider text-gold/70">Estd. 2015</p>
          </div>
        </div>
        {links}
        <div className="mt-auto border-t border-roast-700 pt-4">
          <p className="truncate px-2 text-sm font-semibold">{user.name}</p>
          <p className="px-2 text-[11px] text-cream/45">
            {user.role === "ADMIN" ? "Administrator" : user.supplierId}
          </p>
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            className="mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-cream/60 hover:bg-ember/20 hover:text-red-300"
          >
            <LogOut size={16} /> {loggingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-roast-700 bg-roast-900/95 px-3 py-3 backdrop-blur md:px-6">
          <div className="flex items-center gap-3 md:hidden">
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="rounded-lg border border-roast-600 p-2 text-cream"
              aria-label="Toggle navigation"
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span className="text-sm font-black tracking-wide">{shopName}</span>
          </div>
          <div className="hidden items-center gap-2 text-xs text-cream/45 md:flex">
            <BarChart3 size={15} />
            Imagination and Inspiration · Puzhal-Ambattur Road, Surappettu
          </div>
          <div className="flex items-center gap-2">
            <InstallApp />
            <span className="hidden rounded-full border border-gold/25 px-3 py-1 text-xs font-bold text-gold sm:inline">
              {user.role === "ADMIN" ? "ADMIN" : user.supplierId}
            </span>
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              className="rounded-lg border border-roast-600 p-2 text-cream/70 md:hidden"
              aria-label="Sign out"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        {open && (
          <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setOpen(false)}>
            <div className="h-full w-64 overflow-y-auto border-r border-roast-700 bg-roast-950 p-4" onClick={(event) => event.stopPropagation()}>
              <div className="mb-6 flex items-center gap-3 px-2">
                <Coffee size={22} className="text-gold" />
                <span className="text-sm font-black">{shopName}</span>
              </div>
              {links}
              <p className="mt-6 px-3 text-xs text-cream/45">{user.name}</p>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1500px] p-3 pb-16 md:p-6">{children}</main>
        <footer className="border-t border-roast-700 px-3 py-3 text-center md:px-6">
          <DeveloperCredit />
        </footer>
      </div>
    </div>
  );
}
