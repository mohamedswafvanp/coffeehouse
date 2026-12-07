"use client";

import { useEffect, useState } from "react";
import { Bluetooth, Trash2 } from "lucide-react";
import {
  getDevice,
  isWebBluetoothSupported,
  pairPrinter,
  setDevice,
  warmPrinters,
  type PrinterDevice,
  type PrinterKind,
} from "@/lib/print/web-bluetooth";
import { Button, Panel } from "@/components/ui";

const STATIONS: { kind: PrinterKind; label: string }[] = [
  { kind: "KITCHEN", label: "Kitchen printer" },
  { kind: "CASHIER", label: "Cashier printer" },
];

export function PrinterDeviceSetup() {
  const [supported, setSupported] = useState(false);
  const [assigned, setAssigned] = useState<Record<PrinterKind, PrinterDevice | null>>({
    KITCHEN: null,
    CASHIER: null,
  });
  const [pairing, setPairing] = useState<PrinterKind | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let mounted = true;
    setSupported(isWebBluetoothSupported());
    setAssigned({ KITCHEN: getDevice("KITCHEN"), CASHIER: getDevice("CASHIER") });
    warmPrinters().finally(() => {
      if (!mounted) return;
      setAssigned({ KITCHEN: getDevice("KITCHEN"), CASHIER: getDevice("CASHIER") });
    });
    return () => {
      mounted = false;
    };
  }, []);

  async function pair(kind: PrinterKind) {
    setPairing(kind);
    setMessage("");
    try {
      const device = await pairPrinter(kind);
      setAssigned((current) => ({ ...current, [kind]: device }));
      setMessage(`${device.name} saved as the ${kind === "KITCHEN" ? "kitchen" : "cashier"} printer.`);
    } catch (error) {
      const raw = error instanceof Error ? error.message : "Could not pair the printer";
      setMessage(/cancel/i.test(raw) ? "Pairing cancelled." : raw);
    } finally {
      setPairing(null);
    }
  }

  function forget(kind: PrinterKind) {
    setDevice(kind, null);
    setAssigned((current) => ({ ...current, [kind]: null }));
    setMessage(`${kind === "KITCHEN" ? "Kitchen" : "Cashier"} printer removed from this device.`);
  }

  return (
    <Panel className="p-4">
      <div className="mb-3 flex items-center gap-2 text-gold">
        <Bluetooth size={18} />
        <p className="font-bold">Bluetooth printer pairing</p>
      </div>

      {!supported ? (
        <p className="text-xs leading-relaxed text-cream/55">
          Pairing uses Web Bluetooth, which needs Chrome on Android (or desktop Chrome) over HTTPS. In other browsers
          Bluetooth mode falls back to the 80mm HTML receipt page.
        </p>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-cream/55">
            Tap Pair once and choose the printer in Chrome&apos;s Bluetooth chooser. The app keeps that connection open
            and reconnects automatically after a reload whenever Chrome allows it.
          </p>
          {STATIONS.map(({ kind, label }) => {
            const current = assigned[kind];
            return (
              <div
                key={kind}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-roast-900 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-xs text-cream/60">{label}</p>
                  <p className="truncate text-sm font-semibold">
                    {current ? current.name : <span className="text-cream/40">Not paired</span>}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => pair(kind)}
                    disabled={pairing !== null}
                  >
                    <Bluetooth size={14} /> {pairing === kind ? "Pairing..." : current ? "Re-pair" : "Pair"}
                  </Button>
                  {current && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => forget(kind)} disabled={pairing !== null}>
                      <Trash2 size={14} /> Forget
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {message && <p className="mt-2 text-xs text-gold/80">{message}</p>}
      {supported && (
        <p className="mt-2 text-[11px] leading-relaxed text-cream/35">
          If Chrome still asks you to pair again after reloading, open chrome://flags and enable
          &quot;Web Bluetooth new permissions backend&quot;, then restart Chrome. Newer Chrome versions do this by
          default.
        </p>
      )}
    </Panel>
  );
}
