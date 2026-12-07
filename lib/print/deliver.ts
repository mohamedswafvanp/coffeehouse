import { apiFetch } from "@/lib/client";
import {
  getDevice,
  isWebBluetoothSupported,
  printBase64,
  type PrinterKind,
} from "@/lib/print/web-bluetooth";

export type DeliverableJob = {
  id: string;
  kind: string;
  mode: string;
  browserUrl: string;
};

export type DeliverResult = {
  bluetoothPrinted: number;
  browserOpened: number;
  missingDevice: string[];
  failed: string[];
};

function openBrowserPrint(browserUrl: string) {
  if (!browserUrl) return false;
  window.open(browserUrl, "_blank", "noopener,noreferrer");
  return true;
}

export async function deliverPrintJobs(jobs: DeliverableJob[]): Promise<DeliverResult> {
  const result: DeliverResult = {
    bluetoothPrinted: 0,
    browserOpened: 0,
    missingDevice: [],
    failed: [],
  };
  const browserJobs = jobs.filter((job) => job.mode === "BROWSER");
  const bluetoothJobs = jobs.filter((job) => job.mode === "BLUETOOTH");

  for (const job of browserJobs) {
    if (openBrowserPrint(job.browserUrl)) result.browserOpened += 1;
  }

  if (bluetoothJobs.length === 0) return result;

  // Without Web Bluetooth (unsupported browser or insecure origin) fall back
  // to the 80mm HTML receipt page so the OS print dialog can still print.
  if (!isWebBluetoothSupported()) {
    for (const job of bluetoothJobs) {
      if (openBrowserPrint(job.browserUrl)) result.browserOpened += 1;
    }
    return result;
  }

  for (const job of bluetoothJobs) {
    const kind = job.kind as PrinterKind;
    if (!getDevice(kind)) {
      result.missingDevice.push(kind);
      continue;
    }
    try {
      const bytes = await apiFetch<{ base64: string }>(`/api/print-jobs/${job.id}/bytes`);
      await printBase64(bytes.base64, kind);
      await apiFetch(`/api/print-jobs/${job.id}/ack`, {
        method: "POST",
        body: JSON.stringify({ status: "PRINTED" }),
      });
      result.bluetoothPrinted += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Bluetooth print failed";
      await apiFetch(`/api/print-jobs/${job.id}/ack`, {
        method: "POST",
        body: JSON.stringify({ status: "FAILED", error: message }),
      }).catch(() => undefined);
      result.failed.push(`${kind}: ${message}`);
    }
  }

  return result;
}

export function deliverMessage(result: DeliverResult) {
  if (result.missingDevice.length > 0) {
    return `Pair the ${result.missingDevice.join(" and ").toLowerCase()} printer on this device from the Printers page, then tap print again.`;
  }
  if (result.failed.length > 0) return `Print failed: ${result.failed.join("; ")}`;
  if (result.bluetoothPrinted > 0) return "Slips sent to the Bluetooth printer.";
  if (result.browserOpened > 0) return "Opened the receipt print page.";
  return "";
}
