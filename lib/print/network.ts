import { PrinterTypes, ThermalPrinter } from "node-thermal-printer";
import { buildEscPos } from "@/lib/print/escpos";
import type { ReceiptData } from "@/lib/print/receipt";

export function validPrinterHost(host: string) {
  const trimmed = host.trim();
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(trimmed)) {
    return trimmed.split(".").every((part) => Number(part) >= 0 && Number(part) <= 255);
  }
  return /^[a-zA-Z0-9][a-zA-Z0-9.-]{1,120}$/.test(trimmed);
}

export async function sendNetworkPrint(options: {
  host: string;
  port: number;
  data: ReceiptData;
  drawerKick?: boolean;
  timeoutMs?: number;
}) {
  if (!validPrinterHost(options.host)) throw new Error("Invalid printer host");
  const buffer = buildEscPos(options.data, { drawerKick: options.drawerKick });
  const printer = new ThermalPrinter({
    type: PrinterTypes.EPSON,
    width: 48,
    interface: `tcp://${options.host.trim()}:${options.port || 9100}`,
    options: { timeout: options.timeoutMs ?? 5000 },
  });
  await printer.raw(buffer);
}
