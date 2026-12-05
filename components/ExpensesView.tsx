"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Download, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import { apiFetch, getCsrfToken } from "@/lib/client";
import { formatMoney, shopDate, shopDateTime } from "@/lib/format";
import { paiseToRupees } from "@/lib/money";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, expenseSchema } from "@/lib/validation";
import { Badge, Button, EmptyState, Field, Modal, Panel, SectionTitle, Toast, inputClass } from "@/components/ui";

type Expense = {
  id: string;
  date: string;
  category: string;
  amountPaise: number;
  paymentMethod: string;
  note: string | null;
  receiptPath: string | null;
};
type FormValues = z.input<typeof expenseSchema>;

export function ExpensesView() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalPaise, setTotalPaise] = useState(0);
  const [from, setFrom] = useState(`${shopDate().slice(0, 7)}-01`);
  const [to, setTo] = useState(shopDate());
  const [category, setCategory] = useState("all");
  const [editing, setEditing] = useState<Expense | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: { date: shopDate(), category: "Raw Materials", amount: 0, paymentMethod: "Cash", note: "" },
  });
  const receiptPath = watch("receiptPath");

  const load = useCallback(async () => {
    const query = new URLSearchParams({ from, to });
    if (category !== "all") query.set("category", category);
    try {
      const data = await apiFetch<{ expenses: Expense[]; totalPaise: number }>(`/api/expenses?${query}`);
      setExpenses(data.expenses);
      setTotalPaise(data.totalPaise);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not load expenses");
    }
  }, [from, to, category]);

  useEffect(() => {
    void load();
  }, [load]);

  function openNew() {
    setEditing(null);
    reset({ date: shopDate(), category: "Raw Materials", amount: 0, paymentMethod: "Cash", note: "", receiptPath: "" } as FormValues);
    setModalOpen(true);
  }

  function openEdit(expense: Expense) {
    setEditing(expense);
    reset({
      date: expense.date.slice(0, 10),
      category: expense.category,
      amount: paiseToRupees(expense.amountPaise),
      paymentMethod: expense.paymentMethod,
      note: expense.note || "",
      receiptPath: expense.receiptPath || "",
    } as FormValues);
    setModalOpen(true);
  }

  async function uploadReceipt(file: File) {
    const formData = new FormData();
    formData.append("receipt", file);
    const response = await fetch("/api/uploads", {
      method: "POST",
      headers: { "x-csrf-token": getCsrfToken() },
      body: formData,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Receipt upload failed");
    return data.receiptPath as string;
  }

  async function onSubmit(values: FormValues) {
    setBusy(true);
    try {
      const file = fileRef.current?.files?.[0];
      const path = file ? await uploadReceipt(file) : (values.receiptPath as string) || null;
      const body = JSON.stringify({
        ...values,
        amount: Number(values.amount),
        receiptPath: path,
      });
      await apiFetch(editing ? `/api/expenses/${editing.id}` : "/api/expenses", {
        method: editing ? "PUT" : "POST",
        body,
      });
      setModalOpen(false);
      if (fileRef.current) fileRef.current.value = "";
      setToast(editing ? "Expense updated." : "Expense added.");
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not save expense");
    } finally {
      setBusy(false);
    }
  }

  async function remove(expense: Expense) {
    if (!window.confirm(`Delete ${expense.category} expense?`)) return;
    try {
      await apiFetch(`/api/expenses/${expense.id}`, { method: "DELETE" });
      setToast("Expense deleted.");
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not delete expense");
    }
  }

  const exportQuery = new URLSearchParams({ from, to });
  if (category !== "all") exportQuery.set("category", category);

  return (
    <div>
      <Toast message={toast} />
      <SectionTitle title="Expenses" subtitle="Track every cost with receipts and export reports." />

      <Panel className="mb-4 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs text-cream/60">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`mt-1 ${inputClass}`} /></label>
        <label className="text-xs text-cream/60">To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`mt-1 ${inputClass}`} /></label>
        <label className="text-xs text-cream/60">Category
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`mt-1 ${inputClass}`}>
            <option value="all">All categories</option>
            {EXPENSE_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <div className="flex items-end"><Button className="w-full" onClick={openNew}><Plus size={16} /> Add expense</Button></div>
        <div className="flex items-end gap-2">
          <a className="flex-1 rounded-xl border border-roast-600 px-3 py-2.5 text-center text-xs font-bold" href={`/api/expenses/export?${exportQuery}&format=csv`}>CSV</a>
          <a className="flex-1 rounded-xl border border-roast-600 px-3 py-2.5 text-center text-xs font-bold" href={`/api/expenses/export?${exportQuery}&format=pdf`}>PDF</a>
        </div>
      </Panel>

      <Panel className="mb-3 flex items-center justify-between p-3">
        <p className="text-sm text-cream/60">Filtered total</p>
        <p className="text-xl font-black text-gold">{formatMoney(totalPaise)}</p>
      </Panel>

      {expenses.length === 0 ? (
        <EmptyState title="No expenses found" detail="Add an expense or change the filters." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-roast-700">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-roast-950 text-xs uppercase text-cream/50">
              <tr><th className="p-3">Date</th><th className="p-3">Category</th><th className="p-3">Amount</th><th className="p-3">Payment</th><th className="p-3">Note</th><th className="p-3">Receipt</th><th className="p-3"></th></tr>
            </thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id} className="border-t border-roast-700/60">
                  <td className="p-3 whitespace-nowrap">{shopDateTime(expense.date)}</td>
                  <td className="p-3"><Badge>{expense.category}</Badge></td>
                  <td className="p-3 font-bold text-gold">{formatMoney(expense.amountPaise)}</td>
                  <td className="p-3 text-cream/60">{expense.paymentMethod}</td>
                  <td className="p-3 text-cream/50">{expense.note || "-"}</td>
                  <td className="p-3">{expense.receiptPath ? <a href={expense.receiptPath} target="_blank" rel="noreferrer" className="text-gold hover:underline"><FileText size={16} /></a> : "-"}</td>
                  <td className="p-3">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => openEdit(expense)} className="rounded-lg p-2 text-cream/60 hover:bg-roast-800"><Pencil size={15} /></button>
                      <button type="button" onClick={() => remove(expense)} className="rounded-lg p-2 text-red-400 hover:bg-ember/20"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} title={editing ? "Edit expense" : "Add expense"} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <Field label="Date" error={errors.date?.message}>
            <input type="date" {...register("date")} className={inputClass} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category" error={errors.category?.message}>
              <select {...register("category")} className={inputClass}>
                {EXPENSE_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
            <Field label="Payment method" error={errors.paymentMethod?.message}>
              <select {...register("paymentMethod")} className={inputClass}>
                {PAYMENT_METHODS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Amount (₹)" error={errors.amount?.message}>
            <input type="number" step="0.01" min="0" {...register("amount", { valueAsNumber: true })} className={inputClass} />
          </Field>
          <Field label="Note" error={errors.note?.message}>
            <textarea rows={2} {...register("note")} className={inputClass} />
          </Field>
              <Field label="Receipt photo (optional)" hint="JPG, PNG, WEBP or PDF up to 4 MB">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className={`${inputClass} text-xs`} />
          </Field>
          {receiptPath && <a href={String(receiptPath)} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-gold hover:underline"><Download size={13} /> View current receipt</a>}
          <div className="flex gap-2 pt-2">
            <Button type="submit" className="flex-1" disabled={busy}>{busy ? "Saving..." : "Save expense"}</Button>
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
