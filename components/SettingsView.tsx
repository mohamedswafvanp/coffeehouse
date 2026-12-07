"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, BookOpenCheck, Code2, KeyRound, Lock, Printer, RotateCcw, Save, Trash2 } from "lucide-react";
import { z } from "zod";
import { apiFetch } from "@/lib/client";
import { formatMoney, shopDateTime } from "@/lib/format";
import { deliverMessage, deliverPrintJobs } from "@/lib/print/deliver";
import { passwordSchema, printerSchema, settingsSchema } from "@/lib/validation";
import { PrinterDeviceSetup } from "@/components/PrinterDeviceSetup";
import { Button, DeveloperCredit, Field, LoadingState, Panel, SectionTitle, Spinner, Toast, inputClass } from "@/components/ui";

type Settings = z.input<typeof settingsSchema> & { id: string };
type Printer = z.input<typeof printerSchema>;

type FinancialClose = {
  id: string;
  closedAt: string;
  periodStart: string;
  orderCount: number;
  salesPaise: number;
  expensePaise: number;
  profitPaise: number;
  closedBy: string | null;
  note: string | null;
};

type ClosingInfo = {
  preview: {
    periodStart: string;
    periodEnd: string;
    orderCount: number;
    salesPaise: number;
    expensePaise: number;
    profitPaise: number;
  };
  lastClose: FinancialClose | null;
  closes: FinancialClose[];
};

function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-xl bg-roast-900 p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-cream/40">{label}</p>
      <p className={`mt-1 text-sm font-black ${tone === "bad" ? "text-red-300" : tone === "good" ? "text-emerald-300" : "text-cream"}`}>{value}</p>
    </div>
  );
}

export function SettingsView() {
  const [tab, setTab] = useState<"shop" | "printer" | "closing" | "password" | "developer">("shop");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState<ClosingInfo | null>(null);
  const [closingLoading, setClosingLoading] = useState(true);
  const [closingNote, setClosingNote] = useState("");
  const [resetAfterClose, setResetAfterClose] = useState(true);
  const [confirmText, setConfirmText] = useState("");
  const [closingBusy, setClosingBusy] = useState<"close" | "numbers" | "database" | null>(null);

  const shopForm = useForm<z.input<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      shopName: "COFFEE HOUSE",
      tagline: "Imagination and Inspiration",
      address: "Puzhal-Ambattur Road, Surappettu - 600 066",
      branches: "Potheri, Rathinamangalam, Thailavaram",
      phone: "+91 98470 16595",
      gstin: "",
      footer: "Thank you! Visit again",
      taxPercent: 0,
      autoPrint: true,
    },
  });
  const printerForm = useForm<z.input<typeof printerSchema>>({
    resolver: zodResolver(printerSchema),
    defaultValues: { mode: "NETWORK", kitchenIp: "", cashierIp: "", port: 9100, kitchenDrawerKick: false, cashierDrawerKick: true },
  });
  const passwordForm = useForm<z.input<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const { reset: resetShop } = shopForm;
  const { reset: resetPrinter } = printerForm;

  useEffect(() => {
    apiFetch<{ setting: Settings; printer: Printer }>("/api/settings")
      .then(({ setting, printer }) => {
        resetShop({
          shopName: setting.shopName,
          tagline: setting.tagline || "",
          address: setting.address,
          branches: setting.branches || "",
          phone: setting.phone || "+91 98470 16595",
          gstin: setting.gstin || "",
          footer: setting.footer,
          taxPercent: setting.taxPercent,
          autoPrint: setting.autoPrint,
        });
        resetPrinter({
          mode: printer.mode === "BROWSER" ? "BROWSER" : printer.mode === "BLUETOOTH" ? "BLUETOOTH" : "NETWORK",
          kitchenIp: printer.kitchenIp || "",
          cashierIp: printer.cashierIp || "",
          port: printer.port,
          kitchenDrawerKick: printer.kitchenDrawerKick,
          cashierDrawerKick: printer.cashierDrawerKick,
        });
      })
      .catch(() => setToast("Could not load settings"));
  }, [resetShop, resetPrinter]);

  useEffect(() => {
    apiFetch<ClosingInfo>("/api/settings/closing")
      .then(setClosing)
      .catch(() => setToast("Could not load closing summary"))
      .finally(() => setClosingLoading(false));
  }, []);

  async function refreshClosing() {
    const data = await apiFetch<ClosingInfo>("/api/settings/closing");
    setClosing(data);
  }

  async function saveSettings(values: z.input<typeof settingsSchema>) {
    setBusy(true);
    try {
      await apiFetch("/api/settings", { method: "PUT", body: JSON.stringify(values) });
      setToast("Shop settings saved.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not save settings");
    } finally {
      setBusy(false);
    }
  }

  async function savePrinter(values: z.input<typeof printerSchema>) {
    setBusy(true);
    try {
      await apiFetch("/api/settings/printer", { method: "PUT", body: JSON.stringify(values) });
      setToast("Printer settings saved.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not save printer settings");
    } finally {
      setBusy(false);
    }
  }

  async function testPrint(kind: "KITCHEN" | "CASHIER") {
    setBusy(true);
    try {
      const result = await apiFetch<{
        message?: string;
        browserUrl?: string;
        printJobs?: { id: string; kind: string; mode: string; browserUrl: string }[];
      }>("/api/settings/printer/test", {
        method: "POST",
        body: JSON.stringify({ kind }),
      });
      if (result.printJobs) {
        const delivered = await deliverPrintJobs(result.printJobs);
        setToast(deliverMessage(delivered) || result.message || "Test print queued.");
      } else {
        if (result.browserUrl) window.open(result.browserUrl, "_blank", "noopener,noreferrer");
        setToast(result.message || "Test print sent.");
      }
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Test print failed");
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(values: z.input<typeof passwordSchema>) {
    setBusy(true);
    try {
      await apiFetch("/api/settings/password", { method: "PUT", body: JSON.stringify(values) });
      passwordForm.reset({ currentPassword: "", newPassword: "" });
      setToast("Admin password changed.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not change password");
    } finally {
      setBusy(false);
    }
  }

  async function closePeriod() {
    const message = resetAfterClose
      ? "Close this financial period and restart today's bill & kitchen numbers?"
      : "Close this financial period?";
    if (!window.confirm(message)) return;
    setClosingBusy("close");
    try {
      await apiFetch("/api/settings/closing", {
        method: "POST",
        body: JSON.stringify({ note: closingNote.trim() || undefined, resetNumbers: resetAfterClose }),
      });
      setClosingNote("");
      await refreshClosing();
      setToast("Financial period closed.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not close period");
    } finally {
      setClosingBusy(null);
    }
  }

  async function resetNumbers(kind: "BILL" | "TOKEN" | "BOTH") {
    const label = kind === "BILL" ? "bill numbers" : kind === "TOKEN" ? "kitchen tokens" : "bill & kitchen numbers";
    if (!window.confirm(`Restart today's ${label} from 1?`)) return;
    setClosingBusy("numbers");
    try {
      await apiFetch("/api/settings/reset-numbers", { method: "POST", body: JSON.stringify({ kind }) });
      setToast(`Today's ${label} restarted from 1.`);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not reset numbers");
    } finally {
      setClosingBusy(null);
    }
  }

  async function resetDatabase() {
    if (confirmText !== "RESET") {
      setToast("Type RESET to confirm.");
      return;
    }
    setClosingBusy("database");
    try {
      await apiFetch("/api/settings/reset-database", { method: "POST", body: JSON.stringify({ confirm: "RESET" }) });
      setConfirmText("");
      await refreshClosing();
      setToast("Database transactions cleared.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not reset database");
    } finally {
      setClosingBusy(null);
    }
  }

  return (
    <div>
      <Toast message={toast} />
      <SectionTitle title="Settings" subtitle="Shop details, tax, receipts and printer configuration." />
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {(["shop", "printer", "closing", "password", "developer"] as const).map((item) => (
          <button key={item} type="button" onClick={() => setTab(item)} className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold ${tab === item ? "bg-gold text-roast-950" : "border border-roast-600 text-cream/60"}`}>
            {item === "shop" ? "Shop & Tax" : item === "printer" ? "Printer" : item === "closing" ? "Closing & Reset" : item === "password" ? "Admin Password" : "Developer"}
          </button>
        ))}
      </div>

      {tab === "shop" && (
        <Panel className="p-4">
          <form onSubmit={shopForm.handleSubmit(saveSettings)} className="grid gap-4 md:grid-cols-2">
            <Field label="Shop name" error={shopForm.formState.errors.shopName?.message}><input {...shopForm.register("shopName")} className={inputClass} /></Field>
            <Field label="Tagline" error={shopForm.formState.errors.tagline?.message}><input {...shopForm.register("tagline")} className={inputClass} /></Field>
            <Field label="Address" error={shopForm.formState.errors.address?.message}><input {...shopForm.register("address")} className={inputClass} /></Field>
            <Field label="Branches" error={shopForm.formState.errors.branches?.message}><input {...shopForm.register("branches")} className={inputClass} /></Field>
            <Field label="Print phone number" hint="Shown on the customer bill" error={shopForm.formState.errors.phone?.message}><input {...shopForm.register("phone")} className={inputClass} placeholder="+91 98470 16595" /></Field>
            <Field label="GSTIN (optional)" error={shopForm.formState.errors.gstin?.message}><input {...shopForm.register("gstin")} className={inputClass} /></Field>
            <Field label="Receipt footer" hint="Printed above 'Home Delivery Available'" error={shopForm.formState.errors.footer?.message}><input {...shopForm.register("footer")} className={inputClass} /></Field>
            <Field label="Tax % (optional)" error={shopForm.formState.errors.taxPercent?.message}><input type="number" step="0.01" {...shopForm.register("taxPercent", { valueAsNumber: true })} className={inputClass} /></Field>
            <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" {...shopForm.register("autoPrint")} className="h-4 w-4 accent-[#d9a441]" /> Print to network printer automatically when I choose a copy</label>
            <div className="md:col-span-2"><Button type="submit" disabled={busy}><Save size={16} /> Save settings</Button></div>
          </form>
        </Panel>
      )}

      {tab === "printer" && (
        <Panel className="p-4">
          <form onSubmit={printerForm.handleSubmit(savePrinter)} className="space-y-4">
            <Field
              label="Print mode"
              hint="Bluetooth prints straight from Chrome on Android over Web Bluetooth to a paired printer. Network sends ESC/POS from the server or local print agent over WiFi. Browser opens an 80mm HTML receipt using the OS print dialog."
            >
              <select {...printerForm.register("mode")} className={inputClass}>
                <option value="BLUETOOTH">Mode C - Bluetooth (Web Bluetooth, Android Chrome)</option>
                <option value="NETWORK">Mode A - Network ESC/POS (WiFi/LAN)</option>
                <option value="BROWSER">Mode B - Browser print fallback (USB/OS driver)</option>
              </select>
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Kitchen printer IP / hostname" error={printerForm.formState.errors.kitchenIp?.message}>
                <input {...printerForm.register("kitchenIp")} className={inputClass} placeholder="192.168.1.50" />
              </Field>
              <Field label="Cashier printer IP / hostname" error={printerForm.formState.errors.cashierIp?.message}>
                <input {...printerForm.register("cashierIp")} className={inputClass} placeholder="192.168.1.51" />
              </Field>
            </div>
            <Field label="TCP port" error={printerForm.formState.errors.port?.message}><input type="number" {...printerForm.register("port", { valueAsNumber: true })} className={inputClass} /></Field>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...printerForm.register("kitchenDrawerKick")} className="h-4 w-4 accent-[#d9a441]" /> Kitchen cash drawer kick</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...printerForm.register("cashierDrawerKick")} className="h-4 w-4 accent-[#d9a441]" /> Cashier cash drawer kick</label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy}><Save size={16} /> Save printer settings</Button>
              <Button type="button" variant="secondary" onClick={() => testPrint("KITCHEN")} disabled={busy}><Printer size={16} /> Test kitchen print</Button>
              <Button type="button" variant="secondary" onClick={() => testPrint("CASHIER")} disabled={busy}><Printer size={16} /> Test cashier print</Button>
            </div>
          </form>
          <div className="mt-5">
            <PrinterDeviceSetup />
          </div>
          <div className="mt-5 rounded-xl bg-roast-900 p-4 text-xs leading-relaxed text-cream/60">
            Bluetooth (Mode C): open this site in Chrome on each Android phone/tablet, pair that device to its kitchen and cashier printers in the panel above, then use Test Print. No app install is needed. WiFi (Mode A): give each printer a static IP and enter both IPs above; if the web server is cloud-hosted it cannot reach the shop LAN, so run the local print agent on the shop PC.
          </div>
        </Panel>
      )}

      {tab === "closing" && (
        <div className="space-y-4">
          <Panel className="p-4">
            <div className="mb-4 flex items-center gap-2 text-gold"><BookOpenCheck size={18} /><p className="font-bold">Financial period</p></div>
            {closingLoading || !closing ? (
              <LoadingState label="Loading summary..." />
            ) : (
              <>
                <p className="mb-3 text-xs text-cream/50">
                  {shopDateTime(closing.preview.periodStart)} &rarr; {shopDateTime(closing.preview.periodEnd)}
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Stat label="Orders" value={String(closing.preview.orderCount)} />
                  <Stat label="Sales" value={formatMoney(closing.preview.salesPaise)} />
                  <Stat label="Expenses" value={formatMoney(closing.preview.expensePaise)} />
                  <Stat label="Profit" value={formatMoney(closing.preview.profitPaise)} tone={closing.preview.profitPaise >= 0 ? "good" : "bad"} />
                </div>
                <div className="mt-4 space-y-3">
                  <Field label="Closing note (optional)">
                    <input value={closingNote} onChange={(event) => setClosingNote(event.target.value)} className={inputClass} placeholder="e.g. FY 2025-26 closed" />
                  </Field>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={resetAfterClose} onChange={(event) => setResetAfterClose(event.target.checked)} className="h-4 w-4 accent-[#d9a441]" /> Restart bill & kitchen token numbers after closing
                  </label>
                  <Button onClick={closePeriod} disabled={closingBusy !== null}>
                    {closingBusy === "close" ? <Spinner size={16} /> : <Lock size={16} />} Close financial period now
                  </Button>
                </div>
                {closing.lastClose && (
                  <p className="mt-3 text-xs text-cream/40">Last closed {shopDateTime(closing.lastClose.closedAt)} by {closing.lastClose.closedBy || "admin"}.</p>
                )}
              </>
            )}
          </Panel>

          <Panel className="p-4">
            <p className="mb-1 font-bold text-cream">Reset numbering</p>
            <p className="mb-3 text-xs text-cream/50">Restarts today&apos;s counters from 1. Past bills and tokens are not changed.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => resetNumbers("BILL")} disabled={closingBusy !== null}>
                {closingBusy === "numbers" ? <Spinner size={16} /> : <RotateCcw size={16} />} Reset bill numbers
              </Button>
              <Button variant="secondary" onClick={() => resetNumbers("TOKEN")} disabled={closingBusy !== null}>
                <RotateCcw size={16} /> Reset kitchen tokens
              </Button>
              <Button variant="secondary" onClick={() => resetNumbers("BOTH")} disabled={closingBusy !== null}>
                <RotateCcw size={16} /> Reset both
              </Button>
            </div>
          </Panel>

          {closing && closing.closes.length > 0 && (
            <Panel className="p-4">
              <p className="mb-3 font-bold text-cream">Closing history</p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-cream/40">
                    <tr>
                      <th className="py-2 pr-3">Closed</th>
                      <th className="py-2 pr-3">Orders</th>
                      <th className="py-2 pr-3">Sales</th>
                      <th className="py-2 pr-3">Expenses</th>
                      <th className="py-2 pr-3">Profit</th>
                      <th className="py-2">By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {closing.closes.map((row) => (
                      <tr key={row.id} className="border-t border-roast-700/60 text-cream/80">
                        <td className="py-2 pr-3">{shopDateTime(row.closedAt)}</td>
                        <td className="py-2 pr-3">{row.orderCount}</td>
                        <td className="py-2 pr-3">{formatMoney(row.salesPaise)}</td>
                        <td className="py-2 pr-3">{formatMoney(row.expensePaise)}</td>
                        <td className="py-2 pr-3">{formatMoney(row.profitPaise)}</td>
                        <td className="py-2">{row.closedBy || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          <Panel className="border-ember/40 p-4">
            <div className="mb-2 flex items-center gap-2 text-red-300"><AlertTriangle size={18} /><p className="font-bold">Danger zone</p></div>
            <p className="text-xs text-cream/55">Delete all orders, print jobs, expenses, counters, closings and audit history. Menu, suppliers, users and shop settings are kept.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Field label='Type "RESET" to confirm'>
                  <input value={confirmText} onChange={(event) => setConfirmText(event.target.value)} className={inputClass} placeholder="RESET" />
                </Field>
              </div>
              <Button variant="danger" onClick={resetDatabase} disabled={closingBusy !== null || confirmText !== "RESET"}>
                {closingBusy === "database" ? <Spinner size={16} /> : <Trash2 size={16} />} Reset database
              </Button>
            </div>
          </Panel>
        </div>
      )}

      {tab === "password" && (
        <Panel className="max-w-lg p-4">
          <div className="mb-4 flex items-center gap-2 text-gold"><KeyRound size={18} /><p className="font-bold">Change admin password</p></div>
          <form onSubmit={passwordForm.handleSubmit(changePassword)} className="space-y-3">
            <Field label="Current password" error={passwordForm.formState.errors.currentPassword?.message}>
              <input type="password" {...passwordForm.register("currentPassword")} className={inputClass} />
            </Field>
            <Field label="New password" error={passwordForm.formState.errors.newPassword?.message} hint="At least 8 characters">
              <input type="password" {...passwordForm.register("newPassword")} className={inputClass} />
            </Field>
            <Button type="submit" disabled={busy}>Change password</Button>
          </form>
        </Panel>
      )}

      {tab === "developer" && (
        <Panel className="p-4">
          <div className="mb-4 flex items-center gap-2 text-gold"><Code2 size={18} /><p className="font-bold">Developer information</p></div>
          <DeveloperCredit detailed />
        </Panel>
      )}
    </div>
  );
}
