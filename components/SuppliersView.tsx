"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Pencil, Plus, Trash2, UserCheck, UserX } from "lucide-react";
import { z } from "zod";
import { apiFetch } from "@/lib/client";
import { formatMoney } from "@/lib/format";
import { supplierSchema } from "@/lib/validation";
import { Badge, Button, EmptyState, Field, Modal, Panel, SectionTitle, Toast, inputClass } from "@/components/ui";

type SupplierRow = {
  id: string;
  name: string;
  supplierId: string;
  phone: string | null;
  active: boolean;
  orderCount: number;
  salesPaise: number;
};
type FormValues = z.input<typeof supplierSchema>;

export function SuppliersView() {
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(supplierSchema),
    defaultValues: { name: "", supplierId: "", phone: "", password: "", active: true },
  });
  const active = watch("active");

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ suppliers: SupplierRow[] }>("/api/suppliers");
      setSuppliers(data.suppliers);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not load suppliers");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openNew() {
    setEditing(null);
    reset({ name: "", supplierId: "", phone: "", password: "", active: true });
    setOpen(true);
  }

  function openEdit(supplier: SupplierRow) {
    setEditing(supplier);
    reset({
      name: supplier.name,
      supplierId: supplier.supplierId,
      phone: supplier.phone || "",
      password: "",
      active: supplier.active,
    });
    setOpen(true);
  }

  async function onSubmit(values: FormValues) {
    if (!editing && !values.password) {
      setToast("Password is required for a new supplier");
      return;
    }
    setBusy(true);
    try {
      const body = {
        ...values,
        supplierId: String(values.supplierId).trim().toUpperCase(),
        password: values.password ? String(values.password) : undefined,
      };
      await apiFetch(editing ? `/api/suppliers/${editing.id}` : "/api/suppliers", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      setOpen(false);
      setToast(editing ? "Supplier updated." : "Supplier created.");
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not save supplier");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(supplier: SupplierRow) {
    try {
      await apiFetch(`/api/suppliers/${supplier.id}`, {
        method: "PUT",
        body: JSON.stringify({ active: !supplier.active }),
      });
      setToast(supplier.active ? "Supplier deactivated." : "Supplier activated.");
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not update supplier");
    }
  }

  async function remove(supplier: SupplierRow) {
    if (!window.confirm(`Delete ${supplier.name}? Past orders are kept.`)) return;
    try {
      await apiFetch(`/api/suppliers/${supplier.id}`, { method: "DELETE" });
      setToast("Supplier deleted.");
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not delete supplier");
    }
  }

  return (
    <div>
      <Toast message={toast} />
      <SectionTitle title="Suppliers" subtitle="Create staff logins and review their order totals." />
      <div className="mb-4 flex justify-end"><Button onClick={openNew}><Plus size={16} /> Add supplier</Button></div>

      {suppliers.length === 0 ? (
        <EmptyState title="No suppliers yet" detail="Create the first supplier login." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {suppliers.map((supplier) => (
            <Panel key={supplier.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-cream">{supplier.name}</p>
                  <p className="text-xs text-gold/80">{supplier.supplierId}</p>
                </div>
                <Badge tone={supplier.active ? "good" : "bad"}>{supplier.active ? "Active" : "Inactive"}</Badge>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-lg bg-roast-900 p-2"><p className="text-[10px] uppercase text-cream/40">Orders</p><p className="font-bold">{supplier.orderCount}</p></div>
                <div className="rounded-lg bg-roast-900 p-2"><p className="text-[10px] uppercase text-cream/40">Sales</p><p className="font-bold text-gold">{formatMoney(supplier.salesPaise)}</p></div>
              </div>
              <p className="mt-2 text-xs text-cream/40">Phone: {supplier.phone || "-"}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => openEdit(supplier)}><Pencil size={14} /> Edit</Button>
                <Button size="sm" variant="secondary" onClick={() => toggleActive(supplier)}>
                  {supplier.active ? <UserX size={14} /> : <UserCheck size={14} />}
                  {supplier.active ? "Deactivate" : "Activate"}
                </Button>
                <Button size="sm" variant="danger" onClick={() => remove(supplier)}><Trash2 size={14} /> Delete</Button>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Modal open={open} title={editing ? `Edit ${editing.name}` : "New supplier"} onClose={() => setOpen(false)}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <Field label="Name" error={errors.name?.message}>
            <input {...register("name")} className={inputClass} placeholder="Counter staff" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Supplier ID" error={errors.supplierId?.message}>
              <input {...register("supplierId")} className={inputClass} placeholder="SUP002" />
            </Field>
            <Field label="Phone" error={errors.phone?.message}>
              <input {...register("phone")} className={inputClass} placeholder="9876543210" />
            </Field>
          </div>
          <Field label={editing ? "Reset password (optional)" : "Password"} error={errors.password?.message} hint={editing ? "Leave blank to keep the current password" : "At least 6 characters"}>
            <input type="password" {...register("password")} className={inputClass} placeholder="••••••" />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register("active")} className="h-4 w-4 accent-[#d9a441]" />
            Active login
          </label>
          {active === false && <p className="text-xs text-red-300">Inactive suppliers cannot log in or use existing sessions.</p>}
          <div className="flex gap-2 pt-2">
            <Button type="submit" className="flex-1" disabled={busy}>{busy ? "Saving..." : "Save supplier"}</Button>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
