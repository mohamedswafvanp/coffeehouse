"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Printer, Save } from "lucide-react";
import { z } from "zod";
import { apiFetch } from "@/lib/client";
import { deliverMessage, deliverPrintJobs } from "@/lib/print/deliver";
import { passwordSchema, printerSchema, settingsSchema } from "@/lib/validation";
import { PrinterDeviceSetup } from "@/components/PrinterDeviceSetup";
import { Button, Field, Panel, SectionTitle, Toast, inputClass } from "@/components/ui";

type Settings = z.input<typeof settingsSchema> & { id: string };
type Printer = z.input<typeof printerSchema>;

export function SettingsView() {
  const [tab, setTab] = useState<"shop" | "printer" | "password">("shop");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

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

  return (
    <div>
      <Toast message={toast} />
      <SectionTitle title="Settings" subtitle="Shop details, tax, receipts and printer configuration." />
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {(["shop", "printer", "password"] as const).map((item) => (
          <button key={item} type="button" onClick={() => setTab(item)} className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold ${tab === item ? "bg-gold text-roast-950" : "border border-roast-600 text-cream/60"}`}>
            {item === "shop" ? "Shop & Tax" : item === "printer" ? "Printer" : "Admin Password"}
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
            <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" {...shopForm.register("autoPrint")} className="h-4 w-4 accent-[#d9a441]" /> Attempt network printing on every order</label>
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
    </div>
  );
}
