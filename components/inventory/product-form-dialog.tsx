"use client";

import { useMemo, useState } from "react";
import { Wand2 } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { ValidationError, validateProduct } from "@/lib/domain";
import { CATEGORIES, type Category, type Product, type ProductInput } from "@/types";
import { useMoney } from "./status";

type FormState = Record<keyof ProductInput, string>;

function toForm(p: Product | null, defaults: { minStock: number; leadTime: number }): FormState {
  return {
    name: p?.name ?? "",
    sku: p?.sku ?? "",
    category: p?.category ?? "Groceries",
    description: p?.description ?? "",
    costPrice: p ? String(p.costPrice) : "",
    sellingPrice: p ? String(p.sellingPrice) : "",
    quantity: p ? String(p.quantity) : "0",
    minStock: String(p?.minStock ?? defaults.minStock),
    supplier: p?.supplier ?? "",
    leadTimeDays: String(p?.leadTimeDays ?? defaults.leadTime),
    expectedDailySales: p?.expectedDailySales ? String(p.expectedDailySales) : "",
    imageUrl: p?.imageUrl ?? "",
  };
}

function fromForm(f: FormState): ProductInput {
  const n = (v: string) => (v.trim() === "" ? NaN : Number(v));
  return {
    name: f.name,
    sku: f.sku,
    category: f.category as Category,
    description: f.description,
    costPrice: n(f.costPrice),
    sellingPrice: n(f.sellingPrice),
    quantity: n(f.quantity),
    minStock: n(f.minStock),
    supplier: f.supplier,
    leadTimeDays: n(f.leadTimeDays),
    expectedDailySales: f.expectedDailySales.trim() === "" ? 0 : Number(f.expectedDailySales),
    imageUrl: f.imageUrl,
  };
}

export function ProductFormDialog() {
  const { productForm, closeProductForm } = useInventory();
  return (
    <Dialog open={!!productForm} onOpenChange={(o) => !o && closeProductForm()}>
      {productForm && (
        <ProductForm key={productForm.mode === "edit" ? productForm.productId : "new"} />
      )}
    </Dialog>
  );
}

/** Keyed by product, so its state starts fresh every time the dialog opens. */
function ProductForm() {
  const { productForm, closeProductForm, products, settings, createProduct, updateProduct, viewProduct } = useInventory();
  const money = useMoney();
  const editing = productForm?.mode === "edit" ? products.find((p) => p.id === productForm.productId) ?? null : null;
  const [form, setForm] = useState<FormState>(() =>
    toForm(editing, {
      minStock: settings?.defaultMinStock ?? 10,
      leadTime: settings?.defaultLeadTimeDays ?? 3,
    })
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);

  const suppliers = useMemo(
    () => [...new Set(products.map((p) => p.supplier).filter(Boolean))].sort(),
    [products]
  );

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const next = { ...form, [key]: e.target.value };
    setForm(next);
    // Re-validate live once the user has tried to submit.
    if (touched) {
      try {
        validateProduct(fromForm(next), products, editing?.id);
        setErrors({});
      } catch (err) {
        if (err instanceof ValidationError) setErrors(err.fields);
      }
    }
  };

  const generateSku = () => {
    const prefix = form.category.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "SKU";
    const word = form.name.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean)[0]?.slice(0, 5).toUpperCase() || "ITEM";
    let sku = `${prefix}-${word}`;
    let i = 2;
    while (products.some((p) => p.sku === sku && p.id !== editing?.id)) sku = `${prefix}-${word}-${i++}`;
    setForm({ ...form, sku });
    if (errors.sku) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "sku")));
  };

  const cost = Number(form.costPrice);
  const price = Number(form.sellingPrice);
  const margin = price > 0 && cost >= 0 && form.costPrice !== "" ? (price - cost) / price : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    const input = fromForm(form);
    try {
      validateProduct(input, products, editing?.id);
    } catch (err) {
      if (err instanceof ValidationError) {
        setErrors(err.fields);
        document.getElementById(`pf-${Object.keys(err.fields)[0]}`)?.focus();
        return;
      }
    }
    setSaving(true);
    try {
      const saved = editing ? await updateProduct(editing.id, input) : await createProduct(input);
      closeProductForm();
      if (!editing) viewProduct(saved.id);
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fields);
    } finally {
      setSaving(false);
    }
  };

  const err = (k: keyof FormState) => errors[k];
  const inv = (k: keyof FormState) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `pf-${k}-error` : undefined });

  return (
      <DialogContent
        size="lg"
        title={editing ? `Edit ${editing.name}` : "Add product"}
        description={editing ? "Changes apply immediately. Changing stock here is logged as an adjustment." : "Add a product to start tracking its stock and sales."}
      >
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-6">
            <section className="grid gap-4 sm:grid-cols-2">
              <Field label="Product name" htmlFor="pf-name" required error={err("name")} className="sm:col-span-2">
                <Input id="pf-name" value={form.name} onChange={set("name")} placeholder="e.g. White bread 700g" autoFocus {...inv("name")} />
              </Field>
              <Field label="SKU or barcode" htmlFor="pf-sku" required error={err("sku")} hint="Scan or type the barcode, or generate a code.">
                <div className="flex gap-2">
                  <Input id="pf-sku" value={form.sku} onChange={set("sku")} className="font-mono uppercase" placeholder="6001234567890" {...inv("sku")} />
                  <Button type="button" variant="outline" size="icon" onClick={generateSku} title="Generate SKU" aria-label="Generate SKU">
                    <Wand2 />
                  </Button>
                </div>
              </Field>
              <Field label="Category" htmlFor="pf-category" required error={err("category")}>
                <NativeSelect id="pf-category" value={form.category} onChange={set("category")}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Description" htmlFor="pf-description" className="sm:col-span-2">
                <Textarea id="pf-description" value={form.description} onChange={set("description")} rows={2} placeholder="Optional: size, flavour, storage notes" />
              </Field>
            </section>

            <section>
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-subtle-foreground">Pricing</h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Cost price" htmlFor="pf-costPrice" required error={err("costPrice")}>
                  <Input id="pf-costPrice" inputMode="decimal" type="number" min={0} step="0.01" value={form.costPrice} onChange={set("costPrice")} className="tabular" {...inv("costPrice")} />
                </Field>
                <Field label="Selling price" htmlFor="pf-sellingPrice" required error={err("sellingPrice")}>
                  <Input id="pf-sellingPrice" inputMode="decimal" type="number" min={0} step="0.01" value={form.sellingPrice} onChange={set("sellingPrice")} className="tabular" {...inv("sellingPrice")} />
                </Field>
                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium">Margin</p>
                  <div className="flex h-9 items-center rounded-md border border-dashed px-3 text-sm tabular text-muted-foreground">
                    {margin === null ? "—" : `${Math.round(margin * 100)}% · ${money(price - cost)} per unit`}
                  </div>
                </div>
              </div>
            </section>

            <section>
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-subtle-foreground">Stock & supply</h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label={editing ? "Current stock" : "Opening stock"} htmlFor="pf-quantity" required error={err("quantity")}>
                  <Input id="pf-quantity" inputMode="numeric" type="number" min={0} step={1} value={form.quantity} onChange={set("quantity")} className="tabular" {...inv("quantity")} />
                </Field>
                <Field label="Minimum stock" htmlFor="pf-minStock" required error={err("minStock")} hint="Alert below this level">
                  <Input id="pf-minStock" inputMode="numeric" type="number" min={0} step={1} value={form.minStock} onChange={set("minStock")} className="tabular" {...inv("minStock")} />
                </Field>
                <Field label="Lead time (days)" htmlFor="pf-leadTimeDays" required error={err("leadTimeDays")} hint="Order to delivery">
                  <Input id="pf-leadTimeDays" inputMode="numeric" type="number" min={0} max={120} step={1} value={form.leadTimeDays} onChange={set("leadTimeDays")} className="tabular" {...inv("leadTimeDays")} />
                </Field>
                <Field label="Supplier" htmlFor="pf-supplier" className="sm:col-span-2">
                  <Input id="pf-supplier" list="pf-supplier-list" value={form.supplier} onChange={set("supplier")} placeholder="Who you buy from" />
                  <datalist id="pf-supplier-list">
                    {suppliers.map((s) => <option key={s} value={s} />)}
                  </datalist>
                </Field>
                <Field
                  label="Expected sales / day"
                  htmlFor="pf-expectedDailySales"
                  error={err("expectedDailySales")}
                  hint="Optional. Used as an estimate until sales are recorded."
                >
                  <Input id="pf-expectedDailySales" inputMode="decimal" type="number" min={0} step="0.1" value={form.expectedDailySales} onChange={set("expectedDailySales")} className="tabular" placeholder="0" {...inv("expectedDailySales")} />
                </Field>
              </div>
            </section>

            <Field label="Image link" htmlFor="pf-imageUrl" error={err("imageUrl")} hint="Optional https:// link to a product photo.">
              <Input id="pf-imageUrl" type="url" value={form.imageUrl} onChange={set("imageUrl")} placeholder="https://" {...inv("imageUrl")} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeProductForm}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? "Save changes" : "Add product"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
  );
}
