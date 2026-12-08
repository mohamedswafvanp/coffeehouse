import { notFound } from "next/navigation";
import { AutoPrint, PrintButton } from "@/components/AutoPrint";
import { prisma } from "@/lib/prisma";
import { receiptTemplate, type ReceiptData, type ReceiptStyle } from "@/lib/print/receipt";
import { verifyPrintToken } from "@/lib/print/token";

function styleClass(style: ReceiptStyle) {
  switch (style) {
    case "large":
      return "font-bold text-[19px] leading-tight";
    case "bold":
      return "font-bold";
    case "center":
      return "text-center";
    case "centerBold":
      return "text-center font-bold";
    case "centerLarge":
      return "text-center font-black text-[22px] leading-tight";
    case "highlight":
      return "receipt-highlight text-center font-black text-[14px] leading-tight";
    case "divider":
      return "overflow-hidden";
    default:
      return "";
  }
}

export default async function PrintJobPage({
  params,
  searchParams,
}: {
  params: Promise<{ jobId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { jobId } = await params;
  const { token } = await searchParams;
  if (!verifyPrintToken(jobId, token ?? null)) notFound();

  const job = await prisma.printJob.findUnique({ where: { id: jobId } });
  if (!job) notFound();
  const data = JSON.parse(job.payload) as ReceiptData;
  const segments = receiptTemplate(data);

  return (
    <main className="min-h-screen bg-neutral-300 py-4">
      <div className="no-print mx-auto mb-4 flex max-w-[72mm] items-center justify-between gap-2 rounded-lg bg-white p-3 text-xs text-black">
        <span className="font-bold">{job.kind === "CASHIER" ? "CUSTOMER" : job.kind} copy</span>
        <PrintButton />
      </div>
      <div className="receipt-paper shadow-lg">
        <div className="mb-2 text-center text-[10px] uppercase tracking-widest no-print">
          {job.kind === "CASHIER" ? "CUSTOMER" : job.kind} copy
        </div>
        {segments.map((segment, index) =>
          segment.type === "row" ? (
            <div
              key={index}
              className={`flex items-baseline justify-between gap-2 whitespace-nowrap ${styleClass(segment.style)}`}
            >
              <span>{segment.label}</span>
              <span className="shrink-0 tabular-nums">{segment.value}</span>
            </div>
          ) : (
            <div key={index} className={`${styleClass(segment.style)} whitespace-pre-wrap break-words`}>
              {segment.text || "\u00a0"}
            </div>
          ),
        )}
      </div>
      <AutoPrint />
    </main>
  );
}
