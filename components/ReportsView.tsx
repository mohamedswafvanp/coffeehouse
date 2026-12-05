"use client";

import { useEffect, useState } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { formatMoney, shopDate, shopDateTime } from "@/lib/format";
import { Button, EmptyState, Panel, SectionTitle, Toast, inputClass } from "@/components/ui";

type ReportData = {
  summary: { from: string; to: string; orderCount: number; salesPaise: number; expensesPaise: number; netPaise: number };
  orders: {
    id: string;
    orderNo: string;
    supplierName: string | null;
    supplierId: string;
    type: string;
    tableNo: string | null;
    status: string;
    totalPaise: number;
    createdAt: string;
  }[];
  expenses: { id: string; date: string; category: string; paymentMethod: string; amountPaise: number; note: string | null }[];
};

export function ReportsView() {
  const [preset, setPreset] = useState("month");
  const [from, setFrom] = useState(`${shopDate().slice(0, 7)}-01`);
  const [to, setTo] = useState(shopDate());
  const [type, setType] = useState("all");
  const [data, setData] = useState<ReportData | null>(null);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const query = new URLSearchParams({ preset, from, to, type });
        const result = await apiFetch<ReportData>(`/api/reports?${query}`);
        setData(result);
      } catch (error) {
        setToast(error instanceof Error ? error.message : "Could not load report");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [preset, from, to, type]);

  const exportQuery = new URLSearchParams({ preset, from, to, type });
  const customQuery = new URLSearchParams({ preset: "custom", from, to, type });

  return (
    <div>
      <Toast message={toast} />
      <SectionTitle title="Reports" subtitle="Sales and expense reports with CSV and PDF export." />
      <Panel className="mb-4 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-6">
        <label className="text-xs text-cream/60">Period
          <select value={preset} onChange={(e) => setPreset(e.target.value)} className={`mt-1 ${inputClass}`}>
            <option value="today">Today</option><option value="week">This week</option><option value="month">This month</option><option value="custom">Custom</option>
          </select>
        </label>
        <label className="text-xs text-cream/60">From<input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPreset("custom"); }} className={`mt-1 ${inputClass}`} /></label>
        <label className="text-xs text-cream/60">To<input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPreset("custom"); }} className={`mt-1 ${inputClass}`} /></label>
        <label className="text-xs text-cream/60">Report
          <select value={type} onChange={(e) => setType(e.target.value)} className={`mt-1 ${inputClass}`}>
            <option value="all">Sales & expenses</option><option value="sales">Sales only</option><option value="expenses">Expenses only</option>
          </select>
        </label>
        <div className="flex items-end"><a className="flex w-full items-center justify-center gap-1 rounded-xl border border-roast-600 px-3 py-2.5 text-xs font-bold" href={`/api/reports?${preset === "custom" ? customQuery : exportQuery}&format=csv`}><FileSpreadsheet size={14} /> CSV</a></div>
        <div className="flex items-end"><a className="flex w-full items-center justify-center gap-1 rounded-xl border border-roast-600 px-3 py-2.5 text-xs font-bold" href={`/api/reports?${preset === "custom" ? customQuery : exportQuery}&format=pdf`}><FileText size={14} /> PDF</a></div>
      </Panel>

      {loading ? <div className="py-16 text-center text-cream/50">Loading report...</div> : !data ? null : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Panel className="p-4"><p className="text-xs text-cream/50">Sales</p><p className="text-xl font-black text-gold">{formatMoney(data.summary.salesPaise)}</p></Panel>
            <Panel className="p-4"><p className="text-xs text-cream/50">Expenses</p><p className="text-xl font-black">{formatMoney(data.summary.expensesPaise)}</p></Panel>
            <Panel className="p-4"><p className="text-xs text-cream/50">Net profit</p><p className="text-xl font-black text-matcha">{formatMoney(data.summary.netPaise)}</p></Panel>
            <Panel className="p-4"><p className="text-xs text-cream/50">Orders</p><p className="text-xl font-black">{data.summary.orderCount}</p></Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel className="p-4">
              <h2 className="mb-3 font-bold text-gold">Sales</h2>
              {data.orders.length === 0 ? <EmptyState title="No sales in this period" /> : (
                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {data.orders.map((order) => (
                    <div key={order.id} className="flex justify-between rounded-lg bg-roast-900 px-3 py-2 text-sm">
                      <div><p className="font-bold">{order.orderNo}</p><p className="text-xs text-cream/40">{shopDateTime(order.createdAt)} · {order.supplierName || order.supplierId}</p></div>
                      <div className="text-right"><p className="font-black text-gold">{formatMoney(order.totalPaise)}</p><p className="text-[10px] uppercase text-cream/40">{order.status}</p></div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
            <Panel className="p-4">
              <h2 className="mb-3 font-bold text-gold">Expenses</h2>
              {data.expenses.length === 0 ? <EmptyState title="No expenses in this period" /> : (
                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {data.expenses.map((expense) => (
                    <div key={expense.id} className="flex justify-between rounded-lg bg-roast-900 px-3 py-2 text-sm">
                      <div><p className="font-bold">{expense.category}</p><p className="text-xs text-cream/40">{shopDateTime(expense.date)} · {expense.paymentMethod}</p></div>
                      <p className="font-black text-red-300">{formatMoney(expense.amountPaise)}</p>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
