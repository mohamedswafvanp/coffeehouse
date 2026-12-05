import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { sendNetworkPrint } from "@/lib/print/network";
import { getPrintConfig, printerIpFor } from "@/lib/print/queue";
import { buildSampleReceipt, type ReceiptKind } from "@/lib/print/receipt";
import { createPrintToken } from "@/lib/print/token";

const schema = z.object({ kind: z.enum(["KITCHEN", "CASHIER"]) });

export const POST = withAuth(["ADMIN"], async (request, _context, user) => {
  const { kind } = schema.parse(await request.json());
  const [config, setting] = await Promise.all([
    getPrintConfig(),
    prisma.setting.findUnique({ where: { id: "shop" } }),
  ]);
  const receipt = buildSampleReceipt(kind);
  if (setting) {
    Object.assign(receipt, {
      shopName: setting.shopName,
      tagline: setting.tagline,
      address: setting.address,
      branches: setting.branches,
      phone: setting.phone,
      gstin: setting.gstin,
      footer: setting.footer,
      taxPercent: setting.taxPercent,
    });
  }

  if (config.mode === "BROWSER" || config.mode === "BLUETOOTH") {
    const job = await prisma.printJob.create({
      data: {
        kind,
        status: "PENDING",
        mode: config.mode,
        payload: JSON.stringify(receipt),
      },
    });
    await logAudit({ action: "TEST_PRINT", actorId: user.id, actorName: user.name, role: user.role, details: kind });
    return NextResponse.json({
      printed: false,
      mode: config.mode,
      printJobs: [
        {
          id: job.id,
          kind,
          status: job.status,
          mode: job.mode,
          browserUrl: `/print/${job.id}?token=${createPrintToken(job.id)}`,
        },
      ],
      message:
        config.mode === "BLUETOOTH"
          ? "Test slip queued for the paired Bluetooth printer."
          : "Open the print page and select your printer.",
    });
  }

  const ip = printerIpFor(kind as ReceiptKind, config);
  if (!ip) return NextResponse.json({ error: "Set the printer IP first" }, { status: 400 });

  try {
    await sendNetworkPrint({ host: ip, port: config.port, data: receipt, drawerKick: false });
    await logAudit({ action: "TEST_PRINT", actorId: user.id, actorName: user.name, role: user.role, details: kind });
    return NextResponse.json({ printed: true, message: "Test slip printed successfully." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Printer unavailable";
    return NextResponse.json({ error: `Test print failed: ${message}` }, { status: 502 });
  }
});
