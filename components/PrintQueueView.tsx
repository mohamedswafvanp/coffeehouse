"use client";

import { useCallback, useEffect, useState } from "react";
import { Printer, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { shopDateTime } from "@/lib/format";
import { Badge, Button, EmptyState, Panel, SectionTitle, Toast } from "@/components/ui";

type Job = {
  id: string;
  kind: string;
  status: string;
  mode: string;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  printedAt: string | null;
  order: { orderNo: string } | null;
  browserUrl: string;
};

export function PrintQueueView() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ jobs: Job[] }>("/api/print-jobs");
      setJobs(data.jobs);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not load print queue");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function retry(job: Job) {
    setBusy(true);
    try {
      const result = await apiFetch<{ result: { status: string } }>(`/api/print-jobs/${job.id}/retry`, { method: "POST" });
      if (result.result.status !== "PRINTED") {
        setToast("Job queued. Start the print agent or use browser print.");
      } else {
        setToast("Job printed.");
      }
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Retry failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Toast message={toast} />
      <SectionTitle title="Print Queue" subtitle="Monitor kitchen and cashier slips, retry failures and use browser printing." />
      <div className="mb-3 flex justify-end"><Button variant="secondary" onClick={() => void load()}><RefreshCw size={15} /> Refresh</Button></div>
      {jobs.length === 0 ? <EmptyState title="No print jobs" /> : (
        <div className="space-y-2">
          {jobs.map((job) => (
            <Panel key={job.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{job.kind}</span>
                  <span className="text-sm text-cream/60">{job.order?.orderNo || "Test print"}</span>
                  <Badge tone={job.status === "PRINTED" ? "good" : job.status === "FAILED" ? "bad" : "warn"}>{job.status}</Badge>
                  <Badge>{job.mode}</Badge>
                </div>
                <p className="mt-1 text-xs text-cream/40">{shopDateTime(job.createdAt)} · {job.attempts} attempts {job.printedAt ? `· printed ${shopDateTime(job.printedAt)}` : ""}</p>
                {job.lastError && <p className="mt-1 text-xs text-red-300">{job.lastError}</p>}
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => window.open(job.browserUrl, "_blank", "noopener,noreferrer")}><Printer size={14} /> Browser</Button>
                {job.status !== "PRINTED" && <Button size="sm" onClick={() => retry(job)} disabled={busy}><RefreshCw size={14} /> Retry</Button>}
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
