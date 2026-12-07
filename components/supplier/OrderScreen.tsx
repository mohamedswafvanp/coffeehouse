"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Minus, Plus, Printer, Search, ShoppingBasket, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { formatMoney } from "@/lib/format";
import { calculateTotals } from "@/lib/money";
import { deliverMessage, deliverPrintJobs } from "@/lib/print/deliver";
import { warmPrinters } from "@/lib/print/web-bluetooth";
import { Button, EmptyState, LoadingState, Panel, Spinner, Toast } from "@/components/ui";

type MenuItem = { id: string; name: string; pricePaise: number; categoryId: string };
type Category = { id: string; name: string; sortOrder: number; items: MenuItem[] };
type MenuResponse = { categories: Category[]; taxPercent: number; shopName: string };
type CartEntry = { item: MenuItem; qty: number; note: string };
type PrintJobInfo = { id: string; kind: string; status: string; mode: string; browserUrl: string };
type PrintKind = "KITCHEN" | "CASHIER" | "BOTH";
type OrderResult = {
  order: { id: string; orderNo: string; billNo: number | null; tokenNo: number | null; totalPaise: number };
  printJobs: PrintJobInfo[];
  printFailures: { message: string }[];
  browserPrintRequired: boolean;
};

export function OrderScreen() {
  const [menu, setMenu] = useState<MenuResponse | null>(null);
  const [categoryId, setCategoryId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Record<string, CartEntry>>({});
  const [type, setType] = useState<"DINE_IN" | "TAKEAWAY">("DINE_IN");
  const [tableNo, setTableNo] = useState("");
  const [note, setNote] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [success, setSuccess] = useState<OrderResult | null>(null);
  const [printKind, setPrintKind] = useState<PrintKind | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void warmPrinters();
  }, []);

  useEffect(() => {
    apiFetch<MenuResponse>("/api/menu")
      .then((data) => {
        setMenu(data);
        setCategoryId(data.categories[0]?.id || "");
      })
      .catch(() => setToast("Could not load the menu. Please refresh."))
      .finally(() => setLoading(false));
  }, []);

  const entries = useMemo(() => Object.values(cart), [cart]);
  const totals = useMemo(
    () => calculateTotals(entries.map((entry) => ({ pricePaise: entry.item.pricePaise, qty: entry.qty })), menu?.taxPercent ?? 0),
    [entries, menu?.taxPercent],
  );
  const itemCount = entries.reduce((sum, entry) => sum + entry.qty, 0);

  const visibleItems = useMemo(() => {
    if (!menu) return [];
    const term = search.trim().toLowerCase();
    if (term) {
      return menu.categories.flatMap((category) =>
        category.items.filter((item) => item.name.toLowerCase().includes(term)),
      );
    }
    return menu.categories.find((category) => category.id === categoryId)?.items || [];
  }, [menu, categoryId, search]);

  function updateQty(item: MenuItem, delta: number) {
    setCart((current) => {
      const existing = current[item.id];
      const qty = (existing?.qty || 0) + delta;
      if (qty <= 0) {
        const next = { ...current };
        delete next[item.id];
        return next;
      }
      return { ...current, [item.id]: { item, qty, note: existing?.note || "" } };
    });
  }

  function setItemNote(item: MenuItem, value: string) {
    setCart((current) => {
      const existing = current[item.id];
      if (!existing) return current;
      return { ...current, [item.id]: { ...existing, note: value } };
    });
  }

  async function placeOrder() {
    if (entries.length === 0) return;
    if (type === "DINE_IN" && !tableNo.trim()) {
      setToast("Enter a table number or choose takeaway");
      return;
    }
    setBusy(true);
    setToast("");
    try {
      const result = await apiFetch<OrderResult>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          type,
          tableNo: type === "DINE_IN" ? tableNo.trim() : null,
          note: note.trim() || null,
          items: entries.map((entry) => ({
            menuItemId: entry.item.id,
            qty: entry.qty,
            note: entry.note.trim() || null,
          })),
        }),
      });
      setSuccess(result);
      setCart({});
      setTableNo("");
      setNote("");
      setCartOpen(false);
      setToast("Order placed. Choose a copy to print.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not place order");
    } finally {
      setBusy(false);
    }
  }

  async function reprint(kind: PrintKind) {
    if (!success) return;
    setBusy(true);
    setPrintKind(kind);
    try {
      const result = await apiFetch<{ printJobs: PrintJobInfo[]; printFailures: unknown[] }>(
        `/api/orders/${success.order.id}/print`,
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
      setPrintKind(null);
    }
  }

  if (success) {
    return (
      <div>
        <Toast message={toast} />
        <Panel className="mx-auto max-w-xl p-6 text-center">
          <CheckCircle2 size={56} className="mx-auto mb-3 text-matcha" />
          <h1 className="text-2xl font-black text-cream">Order placed</h1>
          <p className="mt-1 text-sm text-cream/55">Order saved. Choose what you want to print.</p>
          <div className="my-6 rounded-xl border border-gold/30 bg-roast-950 py-5">
            <p className="text-xs uppercase tracking-widest text-gold/70">Order number</p>
            <p className="mt-1 text-3xl font-black tracking-wider text-cream">{success.order.orderNo}</p>
            <div className="mt-3 flex items-center justify-center gap-6 text-xs font-bold uppercase tracking-widest text-cream/55">
              <span>Bill No <span className="ml-1 text-base tracking-normal text-gold">{String(success.order.billNo ?? 0).padStart(4, "0")}</span></span>
              <span>Token <span className="ml-1 text-base tracking-normal text-gold">{String(success.order.tokenNo ?? 0).padStart(4, "0")}</span></span>
            </div>
            <p className="mt-2 text-lg font-bold text-gold">{formatMoney(success.order.totalPaise)}</p>
          </div>
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-cream/40">
            {printKind ? "Sending to printer..." : "Print options"}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Button variant="secondary" onClick={() => reprint("KITCHEN")} disabled={busy}>
              {printKind === "KITCHEN" ? <Spinner size={16} /> : <Printer size={16} />} Kitchen Copy
            </Button>
            <Button variant="secondary" onClick={() => reprint("CASHIER")} disabled={busy}>
              {printKind === "CASHIER" ? <Spinner size={16} /> : <Printer size={16} />} Customer Copy
            </Button>
            <Button variant="secondary" onClick={() => reprint("BOTH")} disabled={busy}>
              {printKind === "BOTH" ? <Spinner size={16} /> : <Printer size={16} />} Print Both
            </Button>
          </div>
          <Button className="mt-5 w-full" onClick={() => setSuccess(null)} disabled={busy}>
            Take another order
          </Button>
        </Panel>
      </div>
    );
  }

  return (
    <div className="pb-28">
      <Toast message={toast} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-black uppercase text-cream">Take Order</h1>
          <p className="text-sm text-cream/50">Tap items to add. Prices update instantly.</p>
        </div>
        <div className="flex rounded-xl border border-roast-600 bg-roast-900 p-1">
          {(["DINE_IN", "TAKEAWAY"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setType(option)}
              className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
                type === option ? "bg-gold text-roast-950" : "text-cream/60"
              }`}
            >
              {option === "DINE_IN" ? "Dine In" : "Takeaway"}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_180px]">
        <div className="flex items-center gap-2 rounded-xl border border-roast-600 bg-roast-900 px-3">
          <Search size={18} className="text-gold/70" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search menu items..."
            className="w-full bg-transparent py-3 text-cream outline-none placeholder:text-cream/30"
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} className="text-cream/40">
              <X size={16} />
            </button>
          )}
        </div>
        {type === "DINE_IN" && (
          <input
            value={tableNo}
            onChange={(event) => setTableNo(event.target.value)}
            inputMode="numeric"
            placeholder="Table no."
            className="rounded-xl border border-roast-600 bg-roast-900 px-3 py-3 text-center text-cream outline-none placeholder:text-cream/30 focus:border-gold"
          />
        )}
      </div>

      {!search && menu && menu.categories.length > 0 && (
        <div className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-2 sm:mx-0 sm:px-0">
          {menu.categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setCategoryId(category.id)}
              className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm font-bold transition ${
                categoryId === category.id
                  ? "border-ember bg-ember text-white"
                  : "border-roast-600 bg-roast-850 text-cream/70 hover:border-gold/50"
              }`}
            >
              {category.name}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading menu..." />
      ) : visibleItems.length === 0 ? (
        <EmptyState title="No items found" detail="Try a different search or category." />
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {visibleItems.map((item) => {
            const qty = cart[item.id]?.qty || 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => updateQty(item, 1)}
                className={`relative min-h-[104px] rounded-2xl border p-3 text-left transition active:scale-[0.98] ${
                  qty > 0
                    ? "border-gold bg-roast-700 shadow-[0_0_0_1px_rgba(217,164,65,.4)]"
                    : "border-roast-700 bg-roast-850 hover:border-gold/50"
                }`}
              >
                <span className="block text-sm font-bold leading-snug text-cream">{item.name}</span>
                <span className="mt-3 block text-lg font-black text-gold">{formatMoney(item.pricePaise)}</span>
                {qty > 0 && (
                  <span className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-gold px-1.5 text-xs font-black text-roast-950">
                    {qty}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-gold/20 bg-roast-950/95 p-3 backdrop-blur md:sticky md:bottom-4 md:mx-auto md:mt-4 md:max-w-5xl md:rounded-2xl md:border md:shadow-panel">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <button type="button" onClick={() => setCartOpen(true)} className="text-left">
            <p className="flex items-center gap-1.5 text-sm font-bold text-cream">
              <ShoppingBasket size={17} className="text-gold" /> {itemCount} item{itemCount === 1 ? "" : "s"}
            </p>
            <p className="text-xs text-cream/45">View cart & item notes</p>
          </button>
          <p className="text-xl font-black text-gold">{formatMoney(totals.totalPaise)}</p>
          <Button size="lg" onClick={placeOrder} disabled={busy || itemCount === 0}>
            {busy ? (
              <>
                <Spinner size={16} /> Placing...
              </>
            ) : (
              "Place Order"
            )}
          </Button>
        </div>
      </div>

      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 md:items-stretch md:justify-end" onClick={() => setCartOpen(false)}>
          <div
            className="flex max-h-[88vh] w-full flex-col rounded-t-2xl border border-roast-700 bg-roast-850 md:h-full md:max-h-none md:w-[440px] md:rounded-none md:rounded-l-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-roast-700 p-4">
              <h2 className="text-lg font-bold text-gold">Current order</h2>
              <button type="button" onClick={() => setCartOpen(false)} className="text-cream/50">
                <X size={22} />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {entries.length === 0 ? (
                <EmptyState title="Cart is empty" detail="Tap a menu item to add it." />
              ) : (
                entries.map((entry) => (
                  <div key={entry.item.id} className="rounded-xl border border-roast-700 bg-roast-900 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-cream">{entry.item.name}</p>
                        <p className="text-xs text-cream/45">{formatMoney(entry.item.pricePaise)} each</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateQty(entry.item, -entry.qty)}
                        className="p-1 text-red-400"
                        aria-label={`Remove ${entry.item.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => updateQty(entry.item, -1)}
                          className="rounded-lg border border-roast-600 p-2 text-cream"
                        >
                          <Minus size={15} />
                        </button>
                        <span className="w-6 text-center font-black">{entry.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(entry.item, 1)}
                          className="rounded-lg border border-roast-600 p-2 text-cream"
                        >
                          <Plus size={15} />
                        </button>
                      </div>
                      <p className="font-bold text-gold">
                        {formatMoney(entry.item.pricePaise * entry.qty)}
                      </p>
                    </div>
                    <input
                      value={entry.note}
                      onChange={(event) => setItemNote(entry.item, event.target.value)}
                      placeholder="Note for kitchen (e.g. less sugar)"
                      className="mt-3 w-full rounded-lg border border-roast-700 bg-roast-950 px-3 py-2 text-xs text-cream outline-none placeholder:text-cream/25 focus:border-gold"
                    />
                  </div>
                ))
              )}
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Order note (optional)"
                rows={2}
                className="w-full rounded-xl border border-roast-700 bg-roast-900 px-3 py-2 text-sm text-cream outline-none placeholder:text-cream/25 focus:border-gold"
              />
            </div>
            <div className="border-t border-roast-700 p-4">
              <div className="mb-1 flex justify-between text-sm text-cream/60">
                <span>Subtotal</span>
                <span>{formatMoney(totals.subtotalPaise)}</span>
              </div>
              {totals.taxPaise > 0 && (
                <div className="mb-1 flex justify-between text-sm text-cream/60">
                  <span>Tax</span>
                  <span>{formatMoney(totals.taxPaise)}</span>
                </div>
              )}
              <div className="mb-3 flex justify-between text-lg font-black text-gold">
                <span>Total</span>
                <span>{formatMoney(totals.totalPaise)}</span>
              </div>
              <Button className="w-full" size="lg" onClick={placeOrder} disabled={busy || itemCount === 0}>
                {busy ? (
              <>
                <Spinner size={16} /> Placing...
              </>
            ) : (
              "Place Order"
            )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
