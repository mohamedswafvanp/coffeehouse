"use client";

import { useCallback, useEffect, useState } from "react";
import { Printer, ReceiptText, Search, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { formatMoney, shopDate, shopDateTime } from "@/lib/format";
import { deliverMessage, deliverPrintJobs } from "@/lib/print/deliver";
import { Badge, Button, EmptyState, Modal, Panel, SectionTitle, Toast, inputClass } from "@/components/ui";

type OrderItem = { id: string; nameSnapshot: string; pricePaise: number; qty: number; note: string | null };
type PrintJob = { id: string; kind: string; status: string; mode: string; createdAt: string; lastError: string | null };
type Order = {
  id: string;
  orderNo: string;
  supplierId: string;
  supplierName: string | null;
  tableNo: string | null;
  type: string;
  status: string;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  note: string | null;
  cancellationReason: string | null;
  createdAt: string;
  items: OrderItem[];
  printJobs: PrintJob[];
};
type PrintJobInfo = { id: string; kind: string; status: string; mode: string; browserUrl: string };

export function OrdersView({ admin = false }: { admin?: boolean }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [suppliers, setSuppliers] = useState<{ supplierId: string; name: string }[]>([]);
  const [from, setFrom] = useState(shopDate());
  const [to, setTo] = useState(shopDate());
  const [supplierId, setSupplierId] = useState("all");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ from, to });
      if (admin && supplierId !== "all") query.set("supplierId", supplierId);
      if (admin && status !== "all") query.set("status", status);
      const data = await apiFetch<{ orders: Order[] }>(`/api/orders?${query}`);
      setOrders(data.orders);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not load orders");
    } finally {
      setLoading(false);
    }
  }, [admin, from, to, supplierId, status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!admin) return;
    apiFetch<{ suppliers: { supplierId: string; name: string }[] }>("/api/suppliers")
      .then((data) => setSuppliers(data.suppliers))
      .catch(() => undefined);
  }, [admin]);

  async function reprint(order: Order, kind: "KITCHEN" | "CASHIER" | "BOTH") {
    setBusy(true);
    try {
      const result = await apiFetch<{ printJobs: PrintJobInfo[]; printFailures: unknown[] }>(
        `/api/orders/${order.id}/print`,
        { method: "POST", body: JSON.stringify({ kind }) },
      );
      if (result.printFailures.length > 0) {
        setToast("Printer offline - reprint queued for retry.");
      } else {
        const delivered = await deliverPrintJobs(result.printJobs);
        setToast(deliverMessage(delivered) || "Reprint queued.");
      }
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Reprint failed");
    } finally {
      setBusy(false);
    }
  }

  async function cancelOrder() {
    if (!selected || cancelReason.trim().length < 3) {
      setToast("Enter a cancellation reason");
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/orders/${selected.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      setSelected(null);
      setCancelReason("");
      setToast("Order cancelled.");
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not cancel order");
    } finally {
      setBusy(false);
    }
  }

  const total = orders.reduce((sum, order) => sum + order.totalPaise, 0);

  return (
    <div>
      <Toast message={toast} />
      <SectionTitle
        title={admin ? "All Orders" : "My Orders Today"}
        subtitle={admin ? "Search, view, reprint and cancel orders." : "Your orders placed today with reprint options."}
      />

      {admin && (
        <Panel className="mb-4 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-xs text-cream/60">
            From
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`mt-1 ${inputClass}`} />
          </label>
          <label className="text-xs text-cream/60">
            To
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`mt-1 ${inputClass}`} />
          </label>
          <label className="text-xs text-cream/60">
            Supplier
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={`mt-1 ${inputClass}`}>
              <option value="all">All suppliers</option>
              {suppliers.map((supplier) => (
                <option key={supplier.supplierId} value={supplier.supplierId}>
                  {supplier.name} ({supplier.supplierId})
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-cream/60">
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={`mt-1 ${inputClass}`}>
              <option value="all">All statuses</option>
              <option value="PLACED">Placed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          <div className="flex items-end">
            <Button variant="secondary" className="w-full" onClick={() => void load()}>
              <Search size={15} /> Refresh
            </Button>
          </div>
        </Panel>
      )}

      <Panel className="mb-3 flex items-center justify-between p-3">
        <p className="text-sm font-bold text-cream/70">
          {orders.length} order{orders.length === 1 ? "" : "s"}
        </p>
        <p className="text-lg font-black text-gold">{formatMoney(total)}</p>
      </Panel>

      {loading ? (
        <div className="py-16 text-center text-cream/50">Loading orders...</div>
      ) : orders.length === 0 ? (
        <EmptyState title="No orders found" detail="Orders will appear here as they are placed." />
      ) : (
        <div className="space-y-2">
          {orders.map((order) => (
            <Panel key={order.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
              <button type="button" onClick={() => setSelected(order)} className="min-w-0 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black tracking-wide text-cream">{order.orderNo}</span>
                  <Badge tone={order.status === "CANCELLED" ? "bad" : "good"}>{order.status}</Badge>
                  {order.type === "TAKEAWAY" ? (
                    <Badge>Takeaway</Badge>
                  ) : (
                    <Badge>Table {order.tableNo || "-"}</Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-cream/45">
                  {shopDateTime(order.createdAt)} · {order.supplierName || order.supplierId} · {order.items.reduce((sum, item) => sum + item.qty, 0)} items
                </p>
              </button>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <p className="text-lg font-black text-gold">{formatMoney(order.totalPaise)}</p>
                <Button size="sm" variant="secondary" onClick={() => reprint(order, "BOTH")} disabled={busy}>
                  <Printer size={14} /> Reprint
                </Button>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Modal open={Boolean(selected)} title={selected?.orderNo || "Order"} onClose={() => setSelected(null)} wide>
        {selected && (
          <div>
            <div className="mb-4 grid grid-cols-2 gap-3 rounded-xl bg-roast-900 p-3 text-sm sm:grid-cols-4">
              <div><p className="text-xs text-cream/40">Date</p><p>{shopDateTime(selected.createdAt)}</p></div>
              <div><p className="text-xs text-cream/40">Supplier</p><p>{selected.supplierName || selected.supplierId}</p></div>
              <div><p className="text-xs text-cream/40">Type</p><p>{selected.type === "TAKEAWAY" ? "Takeaway" : `Table ${selected.tableNo || "-"}`}</p></div>
              <div><p className="text-xs text-cream/40">Status</p><p>{selected.status}</p></div>
            </div>
            <div className="space-y-2">
              {selected.items.map((item) => (
                <div key={item.id} className="flex justify-between border-b border-roast-700/60 pb-2 text-sm">
                  <div>
                    <p className="font-semibold">{item.qty}x {item.nameSnapshot}</p>
                    {item.note && <p className="text-xs text-gold/70">Note: {item.note}</p>}
                  </div>
                  <p className="font-bold">{formatMoney(item.pricePaise * item.qty)}</p>
                </div>
              ))}
            </div>
            {selected.note && <p className="mt-3 text-sm text-cream/60">Order note: {selected.note}</p>}
            {selected.cancellationReason && (
              <p className="mt-3 text-sm text-red-300">Cancelled: {selected.cancellationReason}</p>
            )}
            <div className="mt-4 space-y-1 border-t border-roast-700 pt-3 text-sm">
              <div className="flex justify-between text-cream/60"><span>Subtotal</span><span>{formatMoney(selected.subtotalPaise)}</span></div>
              {selected.taxPaise > 0 && <div className="flex justify-between text-cream/60"><span>Tax</span><span>{formatMoney(selected.taxPaise)}</span></div>}
              <div className="flex justify-between text-lg font-black text-gold"><span>Total</span><span>{formatMoney(selected.totalPaise)}</span></div>
            </div>
            <div className="mt-4 rounded-xl bg-roast-900 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-cream/60">
                <ReceiptText size={14} /> Print jobs
              </p>
              {selected.printJobs.length === 0 ? (
                <p className="text-xs text-cream/40">No print jobs recorded.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {selected.printJobs.map((job) => (
                    <Badge key={job.id} tone={job.status === "PRINTED" ? "good" : job.status === "FAILED" ? "bad" : "warn"}>
                      {job.kind}: {job.status}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => reprint(selected, "KITCHEN")} disabled={busy}>
                <Printer size={15} /> Kitchen slip
              </Button>
              <Button variant="secondary" onClick={() => reprint(selected, "CASHIER")} disabled={busy}>
                <Printer size={15} /> Cashier bill
              </Button>
              {admin && selected.status !== "CANCELLED" && (
                <Button variant="danger" onClick={() => setCancelReason("")}>
                  <XCircle size={15} /> Cancel order
                </Button>
              )}
            </div>
            {admin && selected.status !== "CANCELLED" && (
              <div className="mt-3">
                <input
                  value={cancelReason}
                  onChange={(event) => setCancelReason(event.target.value)}
                  placeholder="Cancellation reason"
                  className={inputClass}
                />
                <Button variant="danger" className="mt-2" onClick={cancelOrder} disabled={busy}>
                  Confirm cancellation
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
