import net from "node:net";
import os from "node:os";
import { config } from "dotenv";

config();
config({ path: new URL("../.env", import.meta.url) });

const WEBAPP_URL = (process.env.WEBAPP_URL || "http://localhost:3000").replace(/\/$/, "");
const AGENT_API_KEY = process.env.AGENT_API_KEY || "";
const AGENT_ID = process.env.AGENT_ID || `print-agent-${os.hostname()}`;
const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS || 3000);
const PRINT_TIMEOUT_MS = Number(process.env.PRINT_TIMEOUT_MS || 6000);
const PRINTER_MODE = (process.env.PRINTER_MODE || "NETWORK").toUpperCase();
const SYSTEM_PRINTER_NAME = process.env.SYSTEM_PRINTER_NAME || "RETSOL RTP-81";
const PRINTER_PORT = Number(process.env.PRINTER_PORT || 9100);

function log(message) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function headers(extra = {}) {
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    "x-agent-key": AGENT_API_KEY,
    ...extra,
  };
}

async function request(path, options = {}) {
  const response = await fetch(`${WEBAPP_URL}${path}`, { ...options, headers: headers(options.headers) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

function printNetwork(ip, port, bytes) {
  return new Promise((resolve, reject) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (error) reject(error);
      else resolve();
    };

    socket.setTimeout(PRINT_TIMEOUT_MS);
    socket.once("error", finish);
    socket.once("timeout", () => finish(new Error("Printer connection timed out")));
    socket.connect(port, ip, () => {
      socket.write(bytes, (error) => finish(error));
    });
  });
}

async function printSystem(bytes) {
  const [{ ThermalPrinter, PrinterTypes }, printerModule] = await Promise.all([
    import("node-thermal-printer"),
    import("printer"),
  ]);
  const driver = printerModule.default || printerModule;
  const printer = new ThermalPrinter({
    type: PrinterTypes.EPSON,
    width: 48,
    interface: `printer:${SYSTEM_PRINTER_NAME}`,
    driver,
  });
  await printer.raw(bytes);
}

async function printJob(job) {
  const bytes = Buffer.from(job.bytesBase64, "base64");
  if (PRINTER_MODE === "SYSTEM" || !job.printerIp) {
    await printSystem(bytes);
    return `system printer ${SYSTEM_PRINTER_NAME}`;
  }
  await printNetwork(job.printerIp, PRINTER_PORT, bytes);
  return `${job.printerIp}:${PRINTER_PORT}`;
}

async function processJobs() {
  const { jobs } = await request("/api/print-agent/jobs");
  for (const job of jobs) {
    const claimed = await request(`/api/print-agent/jobs/${job.id}/claim`, {
      method: "POST",
      body: JSON.stringify({ agentId: AGENT_ID }),
    }).catch(() => null);
    if (!claimed?.claimed) continue;

    try {
      const target = await printJob(claimed.job);
      await request(`/api/print-agent/jobs/${job.id}/ack`, {
        method: "POST",
        body: JSON.stringify({ agentId: AGENT_ID, status: "PRINTED" }),
      });
      log(`Printed ${job.kind} job ${job.id} on ${target}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await request(`/api/print-agent/jobs/${job.id}/ack`, {
        method: "POST",
        body: JSON.stringify({ agentId: AGENT_ID, status: "FAILED", error: message }),
      }).catch(() => undefined);
      log(`Print failed for ${job.id}: ${message}`);
    }
  }
}

async function main() {
  if (!AGENT_API_KEY) {
    log("AGENT_API_KEY is not set. Copy it from the web app .env file.");
    process.exitCode = 1;
    return;
  }
  log(`Print agent ${AGENT_ID} started for ${WEBAPP_URL}`);
  log(`Mode: ${PRINTER_MODE}${PRINTER_MODE === "SYSTEM" ? ` (${SYSTEM_PRINTER_NAME})` : ""}`);

  while (true) {
    try {
      await processJobs();
    } catch (error) {
      log(`Polling failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    await sleep(POLL_INTERVAL_MS);
  }
}

process.on("SIGINT", () => {
  log("Print agent stopped.");
  process.exit(0);
});

main();
