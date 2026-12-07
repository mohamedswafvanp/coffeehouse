"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Wallet, Receipt, TrendingUp, TrendingDown, Coffee } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { formatMoney, shopDateTime } from "@/lib/format";
import { Panel, SectionTitle, Spinner, Toast } from "@/components/ui";

type Summary = { salesPaise: number; expensesPaise: number; netPaise: number; orderCount: number };
type DashboardData = {
  today: Summary;
  week: Summary;
  month: Summary;
  topItems: { name: string; qty: number; revenuePaise: number }[];
  salesBySupplier: { supplierId: string; salesPaise: number; orderCount: number }[];
  salesChart: { date: string; sales: number; label: string }[];
  recentOrders: { id: string; orderNo: string; supplierName: string; totalPaise: number; status: string; createdAt: string }[];
};

const chartColors = ["#d9a441", "#b83a2b", "#4f9d69", "#7a5136", "#f5ead7", "#c97b3c"];
const CACHE_KEY = "coffee.dashboard.cache";

function SkeletonBlock({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-roast-800/80 ${className || ""}`} />;
}

function DashboardSkeleton() {
  return (
    <div>
      <SectionTitle title="Dashboard" subtitle="Today, week and month at a glance." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Panel key={index} className="p-4">
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="mt-3 h-7 w-32" />
            <SkeletonBlock className="mt-2 h-3 w-20" />
          </Panel>
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel className="p-4">
          <SkeletonBlock className="h-4 w-40" />
          <SkeletonBlock className="mt-4 h-64" />
        </Panel>
        <Panel className="p-4">
          <SkeletonBlock className="h-4 w-40" />
          <SkeletonBlock className="mt-4 h-64" />
        </Panel>
      </div>
      <div className="mt-6 flex items-center justify-center gap-2 text-xs font-semibold text-cream/45">
        <Spinner size={16} className="text-gold" /> Loading dashboard...
      </div>
    </div>
  );
}

function StatCard({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: React.ReactNode }) {
  return (
    <Panel className="p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-cream/50">{label}</p>
          <p className="mt-2 text-2xl font-black text-cream">{value}</p>
          <p className="mt-1 text-xs text-cream/40">{detail}</p>
        </div>
        <div className="rounded-lg bg-gold/10 p-2 text-gold">{icon}</div>
      </div>
    </Panel>
  );
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    try {
      const cached = window.sessionStorage.getItem(CACHE_KEY);
      if (cached) setData(JSON.parse(cached) as DashboardData);
    } catch {
      // Ignore a corrupted cache and wait for fresh data.
    }

    apiFetch<DashboardData>("/api/dashboard")
      .then((fresh) => {
        if (!active) return;
        setData(fresh);
        try {
          window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
        } catch {
          // Storage can be full or blocked; the live data still renders.
        }
      })
      .catch((error) => {
        if (active) setToast(error instanceof Error ? error.message : "Could not load dashboard");
      });

    return () => {
      active = false;
    };
  }, []);

  if (!data) {
    return <DashboardSkeleton />;
  }

  return (
    <div>
      <Toast message={toast} />
      <SectionTitle title="Dashboard" subtitle="Today, week and month at a glance." />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Today's sales" value={formatMoney(data.today.salesPaise)} detail={`${data.today.orderCount} orders`} icon={<Receipt size={20} />} />
        <StatCard label="Week sales" value={formatMoney(data.week.salesPaise)} detail={`${data.week.orderCount} orders`} icon={<TrendingUp size={20} />} />
        <StatCard label="Month expenses" value={formatMoney(data.month.expensesPaise)} detail="All recorded expenses" icon={<TrendingDown size={20} />} />
        <StatCard label="Net profit (month)" value={formatMoney(data.month.netPaise)} detail="Sales minus expenses" icon={<Wallet size={20} />} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel className="p-4">
          <h2 className="mb-4 font-bold text-gold">Sales - last 7 days</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.salesChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#43291b" />
                <XAxis dataKey="date" tick={{ fill: "#f5ead7", fontSize: 11 }} tickFormatter={(value) => value.slice(5)} />
                <YAxis tick={{ fill: "#f5ead7", fontSize: 11 }} tickFormatter={(value) => `₹${value / 100}`} />
                <Tooltip formatter={(value) => formatMoney(Number(value))} contentStyle={{ background: "#24150e", border: "1px solid #5c3a26", color: "#f5ead7" }} />
                <Bar dataKey="sales" fill="#d9a441" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-4">
          <h2 className="mb-4 font-bold text-gold">Top selling items (month)</h2>
          <div className="h-64">
            {data.topItems.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-cream/40">No sales yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.topItems} dataKey="qty" nameKey="name" outerRadius={85} label>
                    {data.topItems.map((_, index) => (
                      <Cell key={index} fill={chartColors[index % chartColors.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `${value} pcs`} contentStyle={{ background: "#24150e", border: "1px solid #5c3a26", color: "#f5ead7" }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel className="p-4">
          <h2 className="mb-3 font-bold text-gold">Sales by supplier (month)</h2>
          {data.salesBySupplier.length === 0 ? (
            <p className="py-6 text-center text-sm text-cream/40">No supplier sales yet</p>
          ) : (
            <div className="space-y-2">
              {data.salesBySupplier.map((supplier) => (
                <div key={supplier.supplierId} className="flex items-center justify-between rounded-lg bg-roast-900 px-3 py-2">
                  <span className="text-sm font-semibold">{supplier.supplierId}</span>
                  <span className="text-sm text-cream/50">{supplier.orderCount} orders</span>
                  <span className="font-black text-gold">{formatMoney(supplier.salesPaise)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-4">
          <h2 className="mb-3 font-bold text-gold">Recent orders</h2>
          {data.recentOrders.length === 0 ? (
            <p className="py-6 text-center text-sm text-cream/40">No orders yet</p>
          ) : (
            <div className="space-y-2">
              {data.recentOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between rounded-lg bg-roast-900 px-3 py-2">
                  <div>
                    <p className="text-sm font-bold">{order.orderNo}</p>
                    <p className="text-xs text-cream/40">{shopDateTime(order.createdAt)} · {order.supplierName}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-black text-gold">{formatMoney(order.totalPaise)}</p>
                    <p className="text-[10px] uppercase text-cream/40">{order.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Panel className="p-4"><p className="text-xs text-cream/50">Today net</p><p className="text-xl font-black">{formatMoney(data.today.netPaise)}</p></Panel>
        <Panel className="p-4"><p className="text-xs text-cream/50">Week net</p><p className="text-xl font-black">{formatMoney(data.week.netPaise)}</p></Panel>
        <Panel className="p-4 flex items-center gap-3"><Coffee size={22} className="text-gold" /><p className="text-xs text-cream/50">All amounts in Indian Rupees</p></Panel>
      </div>
    </div>
  );
}
