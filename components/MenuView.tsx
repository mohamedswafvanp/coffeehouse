"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { z } from "zod";
import { apiFetch } from "@/lib/client";
import { formatMoney } from "@/lib/format";
import { paiseToRupees } from "@/lib/money";
import { categorySchema, menuItemSchema } from "@/lib/validation";
import { Badge, Button, EmptyState, Field, Modal, Panel, SectionTitle, Toast, inputClass } from "@/components/ui";

type CategoryRow = { id: string; name: string; sortOrder: number; active: boolean; _count: { items: number } };
type MenuRow = { id: string; name: string; pricePaise: number; categoryId: string; active: boolean; category: { name: string } };
type CategoryForm = z.input<typeof categorySchema>;
type ItemForm = z.input<typeof menuItemSchema>;

export function MenuView() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [items, setItems] = useState<MenuRow[]>([]);
  const [tab, setTab] = useState<"categories" | "items">("items");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<"category" | "item" | null>(null);
  const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null);
  const [editingItem, setEditingItem] = useState<MenuRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const categoryForm = useForm<CategoryForm>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", sortOrder: 0, active: true },
  });
  const itemForm = useForm<ItemForm>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: { name: "", categoryId: "", price: 0, active: true },
  });

  const load = useCallback(async () => {
    try {
      const [categoryData, itemData] = await Promise.all([
        apiFetch<{ categories: CategoryRow[] }>("/api/menu/categories"),
        apiFetch<{ items: MenuRow[] }>("/api/menu/items"),
      ]);
      setCategories(categoryData.categories);
      setItems(itemData.items);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not load menu");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function newCategory() {
    setEditingCategory(null);
    categoryForm.reset({ name: "", sortOrder: categories.length, active: true });
    setModal("category");
  }

  function editCategory(category: CategoryRow) {
    setEditingCategory(category);
    categoryForm.reset({ name: category.name, sortOrder: category.sortOrder, active: category.active });
    setModal("category");
  }

  function newItem() {
    setEditingItem(null);
    itemForm.reset({ name: "", categoryId: categories[0]?.id || "", price: 0, active: true });
    setModal("item");
  }

  function editItem(item: MenuRow) {
    setEditingItem(item);
    itemForm.reset({ name: item.name, categoryId: item.categoryId, price: paiseToRupees(item.pricePaise), active: item.active });
    setModal("item");
  }

  async function saveCategory(values: CategoryForm) {
    setBusy(true);
    try {
      await apiFetch(editingCategory ? `/api/menu/categories/${editingCategory.id}` : "/api/menu/categories", {
        method: editingCategory ? "PUT" : "POST",
        body: JSON.stringify(values),
      });
      setModal(null);
      setToast("Category saved.");
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not save category");
    } finally {
      setBusy(false);
    }
  }

  async function saveItem(values: ItemForm) {
    setBusy(true);
    try {
      await apiFetch(editingItem ? `/api/menu/items/${editingItem.id}` : "/api/menu/items", {
        method: editingItem ? "PUT" : "POST",
        body: JSON.stringify({ ...values, price: Number(values.price) }),
      });
      setModal(null);
      setToast("Menu item saved.");
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not save item");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(endpoint: string, id: string, active: boolean) {
    try {
      await apiFetch(`${endpoint}/${id}`, { method: "PUT", body: JSON.stringify({ active: !active }) });
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not update status");
    }
  }

  async function remove(endpoint: string, id: string, label: string) {
    if (!window.confirm(`Delete ${label}?`)) return;
    try {
      await apiFetch(`${endpoint}/${id}`, { method: "DELETE" });
      setToast(`${label} deleted.`);
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not delete");
    }
  }

  const filteredItems = items.filter(
    (item) => item.name.toLowerCase().includes(search.toLowerCase()) || item.category.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div>
      <Toast message={toast} />
      <SectionTitle title="Menu Management" subtitle="Categories, prices and availability. Old orders keep their prices." />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl border border-roast-600 bg-roast-900 p-1">
          <button type="button" onClick={() => setTab("items")} className={`rounded-lg px-4 py-2 text-sm font-bold ${tab === "items" ? "bg-gold text-roast-950" : "text-cream/60"}`}>Items ({items.length})</button>
          <button type="button" onClick={() => setTab("categories")} className={`rounded-lg px-4 py-2 text-sm font-bold ${tab === "categories" ? "bg-gold text-roast-950" : "text-cream/60"}`}>Categories ({categories.length})</button>
        </div>
        <Button onClick={tab === "items" ? newItem : newCategory}><Plus size={16} /> Add {tab === "items" ? "item" : "category"}</Button>
      </div>

      {tab === "items" ? (
        <>
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-roast-600 bg-roast-900 px-3">
            <Search size={17} className="text-gold/70" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search items..." className="w-full bg-transparent py-3 text-cream outline-none placeholder:text-cream/30" />
          </div>
          {filteredItems.length === 0 ? <EmptyState title="No items found" /> : (
            <div className="overflow-x-auto rounded-2xl border border-roast-700">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-roast-950 text-xs uppercase text-cream/50">
                  <tr><th className="p-3">Item</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Status</th><th className="p-3"></th></tr>
                </thead>
                <tbody>
                  {filteredItems.slice(0, 250).map((item) => (
                    <tr key={item.id} className="border-t border-roast-700/60">
                      <td className="p-3 font-semibold">{item.name}</td>
                      <td className="p-3 text-cream/50">{item.category.name}</td>
                      <td className="p-3 font-bold text-gold">{formatMoney(item.pricePaise)}</td>
                      <td className="p-3"><button type="button" onClick={() => toggle("/api/menu/items", item.id, item.active)}><Badge tone={item.active ? "good" : "bad"}>{item.active ? "Available" : "Unavailable"}</Badge></button></td>
                      <td className="p-3">
                        <div className="flex gap-1">
                          <button type="button" onClick={() => editItem(item)} className="rounded-lg p-2 hover:bg-roast-800"><Pencil size={15} /></button>
                          <button type="button" onClick={() => remove("/api/menu/items", item.id, item.name)} className="rounded-lg p-2 text-red-400 hover:bg-ember/20"><Trash2 size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => (
            <Panel key={category.id} className="p-4">
              <div className="flex items-start justify-between">
                <div><p className="font-bold">{category.name}</p><p className="text-xs text-cream/40">{category._count.items} items · order {category.sortOrder}</p></div>
                <button type="button" onClick={() => toggle("/api/menu/categories", category.id, category.active)}><Badge tone={category.active ? "good" : "bad"}>{category.active ? "Active" : "Hidden"}</Badge></button>
              </div>
              <div className="mt-4 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => editCategory(category)}><Pencil size={14} /> Edit</Button>
                <Button size="sm" variant="danger" onClick={() => remove("/api/menu/categories", category.id, category.name)}><Trash2 size={14} /> Delete</Button>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Modal open={modal === "category"} title={editingCategory ? "Edit category" : "New category"} onClose={() => setModal(null)}>
        <form onSubmit={categoryForm.handleSubmit(saveCategory)} className="space-y-3">
          <Field label="Category name" error={categoryForm.formState.errors.name?.message}><input {...categoryForm.register("name")} className={inputClass} /></Field>
          <Field label="Sort order" error={categoryForm.formState.errors.sortOrder?.message}><input type="number" {...categoryForm.register("sortOrder", { valueAsNumber: true })} className={inputClass} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...categoryForm.register("active")} className="h-4 w-4 accent-[#d9a441]" /> Active</label>
          <div className="flex gap-2 pt-2"><Button type="submit" className="flex-1" disabled={busy}>Save category</Button><Button type="button" variant="secondary" onClick={() => setModal(null)}>Cancel</Button></div>
        </form>
      </Modal>

      <Modal open={modal === "item"} title={editingItem ? "Edit item" : "New menu item"} onClose={() => setModal(null)}>
        <form onSubmit={itemForm.handleSubmit(saveItem)} className="space-y-3">
          <Field label="Item name" error={itemForm.formState.errors.name?.message}><input {...itemForm.register("name")} className={inputClass} /></Field>
          <Field label="Category" error={itemForm.formState.errors.categoryId?.message}>
            <select {...itemForm.register("categoryId")} className={inputClass}>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </Field>
          <Field label="Price (₹)" error={itemForm.formState.errors.price?.message}><input type="number" step="0.01" {...itemForm.register("price", { valueAsNumber: true })} className={inputClass} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...itemForm.register("active")} className="h-4 w-4 accent-[#d9a441]" /> Available</label>
          <div className="flex gap-2 pt-2"><Button type="submit" className="flex-1" disabled={busy}>Save item</Button><Button type="button" variant="secondary" onClick={() => setModal(null)}>Cancel</Button></div>
        </form>
      </Modal>
    </div>
  );
}
