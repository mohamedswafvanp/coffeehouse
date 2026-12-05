"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Coffee, LockKeyhole, UserRound } from "lucide-react";
import { z } from "zod";
import { apiFetch } from "@/lib/client";
import { loginSchema } from "@/lib/validation";
import type { Role } from "@/lib/session";

type LoginValues = z.input<typeof loginSchema>;

export function LoginForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { role: "ADMIN", supplierId: "", password: "" },
  });
  const role = watch("role");

  async function onSubmit(values: LoginValues) {
    setBusy(true);
    setServerError("");
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          role: values.role,
          supplierId: values.role === "SUPPLIER" ? values.supplierId?.toUpperCase() : undefined,
          password: values.password,
        }),
      });
      router.replace(next || (values.role === "ADMIN" ? "/dashboard" : "/supplier"));
      router.refresh();
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Login failed");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#43291b,#1a0f0a_60%)] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-gold/40 bg-roast-800 text-gold shadow-panel">
            <Coffee size={32} />
          </div>
          <h1 className="text-3xl font-black tracking-wide text-cream">COFFEE HOUSE</h1>
          <p className="text-sm text-cream/60">Imagination and Inspiration · Estd. 2015</p>
          <p className="mt-1 text-xs text-cream/40">Puzhal-Ambattur Road, Surappettu - 600 066</p>
        </div>

        <div className="rounded-2xl border border-gold/20 bg-roast-850/95 p-6 shadow-panel">
          <h2 className="mb-5 text-lg font-bold text-gold">Staff sign in</h2>
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-roast-950 p-1">
            {(["ADMIN", "SUPPLIER"] as Role[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setValue("role", option)}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  role === option ? "bg-gold text-roast-950" : "text-cream/60 hover:text-cream"
                }`}
              >
                {option === "ADMIN" ? "Admin" : "Supplier"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {role === "SUPPLIER" && (
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-cream/60">
                  Supplier ID
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-roast-600 bg-roast-900 px-3">
                  <UserRound size={17} className="text-gold/70" />
                  <input
                    {...register("supplierId")}
                    autoComplete="username"
                    placeholder="SUP001"
                    className="w-full bg-transparent py-3 text-cream outline-none placeholder:text-cream/30"
                  />
                </div>
                {errors.supplierId && (
                  <p className="mt-1 text-xs text-red-400">{errors.supplierId.message}</p>
                )}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-cream/60">
                {role === "ADMIN" ? "Admin password" : "Password"}
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-roast-600 bg-roast-900 px-3">
                <LockKeyhole size={17} className="text-gold/70" />
                <input
                  {...register("password")}
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="w-full bg-transparent py-3 text-cream outline-none placeholder:text-cream/30"
                />
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-400">{errors.password.message}</p>}
            </div>

            {serverError && (
              <div className="rounded-lg border border-ember/40 bg-ember/10 px-3 py-2 text-sm text-red-300">
                {serverError}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-gold py-3 font-bold text-roast-950 transition hover:bg-amber-300 disabled:opacity-60"
            >
              {busy ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-cream/35">
          Demo supplier: SUP001 / supplier123 · Admin password from ADMIN_PASSWORD
        </p>
      </div>
    </main>
  );
}
