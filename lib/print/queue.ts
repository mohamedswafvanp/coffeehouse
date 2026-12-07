import { ApiError, type AuthUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { buildEscPos } from "@/lib/print/escpos";
import { sendNetworkPrint } from "@/lib/print/network";
import type { ReceiptData } from "@/lib/print/receipt";

const MAX_ATTEMPTS = 5;
const RETRY_DELAY_MS = 60 * 1000;

export type PrintConfig = {
  mode: string;
  kitchenIp: string | null;
  cashierIp: string | null;
  port: number;
  kitchenDrawerKick: boolean;
  cashierDrawerKick: boolean;
  autoPrint: boolean;
};

export async function getPrintConfig(): Promise<PrintConfig> {
  const [config, setting] = await Promise.all([
    prisma.printerConfig.findUnique({ where: { id: "printers" } }),
    prisma.setting.findUnique({ where: { id: "shop" } }),
  ]);
  return {
    mode: config?.mode || "NETWORK",
    kitchenIp: config?.kitchenIp || null,
    cashierIp: config?.cashierIp || null,
    port: config?.port || 9100,
    kitchenDrawerKick: config?.kitchenDrawerKick || false,
    cashierDrawerKick: config?.cashierDrawerKick ?? true,
    autoPrint: setting?.autoPrint ?? true,
  };
}

export function printerIpFor(kind: string, config: PrintConfig) {
  return kind === "KITCHEN" ? config.kitchenIp : config.cashierIp;
}

export function drawerKickFor(kind: string, config: PrintConfig) {
  return kind === "KITCHEN" ? config.kitchenDrawerKick : config.cashierDrawerKick;
}

export async function queuePrintJobs(
  data: ReceiptData,
  config: PrintConfig,
  kinds: ("KITCHEN" | "CASHIER")[] = ["KITCHEN", "CASHIER"],
) {
  const jobs = await Promise.all(
    kinds.map((kind) =>
      prisma.printJob.create({
        data: {
          orderId: data.orderId ?? null,
          kind,
          status: "PENDING",
          mode: config.mode,
          printerIp: config.mode === "NETWORK" ? printerIpFor(kind, config) : null,
          payload: JSON.stringify({ ...data, kind }),
        },
      }),
    ),
  );

  const results = [];
  if (config.mode === "NETWORK" && config.autoPrint) {
    results.push(...(await Promise.all(jobs.map((job) => attemptPrintJob(job.id, config)))));
  }
  return { jobs, results };
}

export async function attemptPrintJob(jobId: string, config?: PrintConfig) {
  const job = await prisma.printJob.findUnique({ where: { id: jobId } });
  if (!job || job.status === "PRINTED" || job.mode !== "NETWORK") {
    return { jobId, status: job?.status ?? "MISSING", printed: false, message: "Waiting for print agent" };
  }
  if (!job.printerIp) {
    return { jobId, status: job.status, printed: false, message: "No printer IP configured" };
  }

  const printConfig = config ?? (await getPrintConfig());
  try {
    const data = JSON.parse(job.payload) as ReceiptData;
    await sendNetworkPrint({
      host: job.printerIp,
      port: printConfig.port,
      data,
      drawerKick: drawerKickFor(job.kind, printConfig),
    });
    await prisma.printJob.update({
      where: { id: job.id },
      data: { status: "PRINTED", printedAt: new Date(), lastError: null, claimedBy: null, claimedAt: null },
    });
    return { jobId, status: "PRINTED", printed: true, message: "Printed" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Printer unavailable";
    const attempts = job.attempts + 1;
    await prisma.printJob.update({
      where: { id: job.id },
      data: {
        status: "FAILED",
        attempts,
        lastError: message.slice(0, 500),
        nextRetryAt: new Date(Date.now() + RETRY_DELAY_MS),
        claimedBy: null,
        claimedAt: null,
      },
    });
    return { jobId, status: "FAILED", printed: false, message };
  }
}

export async function markDueJobsPending() {
  await prisma.printJob.updateMany({
    where: {
      status: "FAILED",
      attempts: { lt: MAX_ATTEMPTS },
      OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: new Date() } }],
    },
    data: { status: "PENDING", nextRetryAt: null, claimedBy: null, claimedAt: null },
  });
}

export async function retryPrintJob(jobId: string) {
  await prisma.printJob.update({
    where: { id: jobId },
    data: {
      status: "PENDING",
      attempts: 0,
      lastError: null,
      nextRetryAt: null,
      claimedBy: null,
      claimedAt: null,
    },
  });
  return attemptPrintJob(jobId);
}

export async function jobBufferBase64(job: {
  kind: string;
  payload: string;
}) {
  const config = await getPrintConfig();
  const data = JSON.parse(job.payload) as ReceiptData;
  return buildEscPos(data, { drawerKick: drawerKickFor(job.kind, config) }).toString("base64");
}

export async function requireClientPrintJob(jobId: string, user: AuthUser) {
  const job = await prisma.printJob.findUnique({
    where: { id: jobId },
    include: { order: { select: { supplierId: true } } },
  });
  if (!job) throw new ApiError(404, "Print job not found", "not_found");
  if (job.mode !== "BLUETOOTH") throw new ApiError(400, "Not a Bluetooth print job", "not_bluetooth");
  if (user.role !== "ADMIN" && job.order?.supplierId !== user.supplierId) {
    throw new ApiError(403, "Access denied", "forbidden");
  }
  return job;
}

export async function acknowledgeClientPrint(jobId: string, status: "PRINTED" | "FAILED", error?: string) {
  if (status === "PRINTED") {
    await prisma.printJob.update({
      where: { id: jobId },
      data: {
        status: "PRINTED",
        printedAt: new Date(),
        lastError: null,
        nextRetryAt: null,
        claimedBy: null,
        claimedAt: null,
      },
    });
    return;
  }
  await prisma.printJob.update({
    where: { id: jobId },
    data: {
      status: "FAILED",
      attempts: { increment: 1 },
      lastError: (error || "Bluetooth print failed").slice(0, 500),
      nextRetryAt: new Date(Date.now() + RETRY_DELAY_MS),
      claimedBy: null,
      claimedAt: null,
    },
  });
}
