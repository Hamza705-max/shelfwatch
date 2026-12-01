"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Camera, ImagePlus, Link2, Loader2, ScanLine, Sparkles, Trash2, Wand2 } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { ValidationError, validateProduct } from "@/lib/domain";
import { isRetailBarcode, lookupBarcode } from "@/lib/barcode-lookup";
import { BarcodeScannerDialog } from "./barcode-scanner";
import { CATEGORIES, type Category, type Product, type ProductInput } from "@/types";
import { useMoney } from "./status";

type FormState = Record<keyof ProductInput, string>;

function toForm(
  p: Product | null,
  defaults: { minStock: number; leadTime: number },
  prefill: Partial<ProductInput> = {}
): FormState {
  const base: FormState = {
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
  for (const [k, v] of Object.entries(prefill)) {
    if (v !== undefined && v !== null) base[k as keyof FormState] = String(v);
  }
  return base;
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
        <ProductForm key={productForm.mode === "edit" ? productForm.productId : `new:${productForm.prefill?.sku ?? ""}`} />
      )}
    </Dialog>
  );
}

/** Keyed by product, so its state starts fresh every time the dialog opens. */
function ProductForm() {
  const { productForm, closeProductForm, products, settings, createProduct, updateProduct, viewProduct, openProductForm, uploadImage, importImage } = useInventory();
  const money = useMoney();
  const editing = productForm?.mode === "edit" ? products.find((p) => p.id === productForm.productId) ?? null : null;
  const prefill = productForm?.mode === "create" ? productForm.prefill : undefined;
  const [form, setForm] = useState<FormState>(() =>
    toForm(
      editing,
      { minStock: settings?.defaultMinStock ?? 10, leadTime: settings?.defaultLeadTimeDays ?? 3 },
      prefill
    )
  );
  const [scanOpen, setScanOpen] = useState(false);
  // Barcode lookup: starts automatically when the form opens from a scan.
  const [lookup, setLookup] = useState<{ state: "idle" | "looking" | "found" | "none"; code: string }>(() =>
    prefill?.sku && isRetailBarcode(prefill.sku) ? { state: "looking", code: prefill.sku } : { state: "idle", code: "" }
  );
  const [duplicate, setDuplicate] = useState<Product | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string>();
  const [showLink, setShowLink] = useState(() => (editing?.imageUrl ?? "").startsWith("https://"));
  const cameraInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  /** Save the database photo into the shop (unless the owner already added one). */
  const copyLookupPhoto = useEffectEvent(async (url: string) => {
    if (form.imageUrl) return;
    setPhotoBusy(true);
    try {
      const stored = await importImage(url);
      setForm((f) => (f.imageUrl ? f : { ...f, imageUrl: stored }));
    } catch {
      // No photo is fine: the owner can take one.
    } finally {
      setPhotoBusy(false);
    }
  });

  // Fill blanks from Open Food Facts. State is only set after the lookup returns.
  useEffect(() => {
    if (lookup.state !== "looking") return;
    const ctrl = new AbortController();
    lookupBarcode(lookup.code, ctrl.signal).then((found) => {
      if (ctrl.signal.aborted) return;
      if (!found) return setLookup({ state: "none", code: lookup.code });
      setForm((f) => ({
        ...f,
        name: f.name.trim() ? f.name : found.name,
        category: found.category && f.category === "Groceries" ? found.category : f.category,
      }));
      setLookup({ state: "found", code: lookup.code });
      if (found.imageUrl) void copyLookupPhoto(found.imageUrl);
    });
    return () => ctrl.abort();
  }, [lookup]);

  /** A scanned or typed barcode: reuse an existing product, else fill the form. */
  const applyBarcode = (raw: string) => {
    const code = raw.trim().toUpperCase();
    const existing = products.find((p) => p.sku.toUpperCase() === code && p.id !== editing?.id);
    setForm((f) => ({ ...f, sku: code }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "sku")));
    setDuplicate(existing ?? null);
    if (!existing && !editing && isRetailBarcode(code)) setLookup({ state: "looking", code });
    else setLookup({ state: "idle", code: "" });
  };

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoBusy(true);
    setPhotoError(undefined);
    try {
      const url = await uploadImage(file);
      setForm((f) => ({ ...f, imageUrl: url }));
      setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "imageUrl")));
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : "Could not add the photo");
    } finally {
      setPhotoBusy(false);
      if (cameraInput.current) cameraInput.current.value = "";
      if (fileInput.current) fileInput.current.value = "";
    }
  };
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
            <section className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="relative flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/50">
                {form.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.imageUrl} alt={form.name ? `Photo of ${form.name}` : "Product photo"} className="size-full object-cover" />
                ) : (
                  <ImagePlus className="size-7 text-subtle-foreground" aria-hidden />
                )}
                {photoBusy && (
                  <div className="absolute inset-0 flex items-center justify-center bg-card/70">
                    <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Saving photo" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-[13px] font-medium">Product photo</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => cameraInput.current?.click()} disabled={photoBusy}>
                    <Camera /> Take photo
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()} disabled={photoBusy}>
                    <ImagePlus /> Choose photo
                  </Button>
                  {form.imageUrl && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setForm((f) => ({ ...f, imageUrl: "" }))} disabled={photoBusy}>
                      <Trash2 /> Remove
                    </Button>
                  )}
                </div>
                <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
                <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
                {photoError || err("imageUrl") ? (
                  <p role="alert" className="text-xs text-critical">{photoError ?? err("imageUrl")}</p>
                ) : (
                  <p className="text-xs text-muted-foreground">Optional. Photos are shrunk before saving.</p>
                )}
                {showLink ? (
                  <Input id="pf-imageUrl" type="url" value={form.imageUrl.startsWith("https://") ? form.imageUrl : ""} onChange={set("imageUrl")} placeholder="https:// link to a photo" aria-label="Photo link" {...inv("imageUrl")} />
                ) : (
                  <button type="button" onClick={() => setShowLink(true)} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                    <Link2 className="size-3" /> Use a web link instead
                  </button>
                )}
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2">
              <Field label="Product name" htmlFor="pf-name" required error={err("name")} className="sm:col-span-2">
                <Input id="pf-name" value={form.name} onChange={set("name")} placeholder="e.g. White bread 700g" autoFocus {...inv("name")} />
              </Field>
              <Field label="Barcode or product code" htmlFor="pf-sku" required error={err("sku")} hint="Scan the barcode, type the numbers, or make up a code for loose items.">
                <div className="flex gap-2">
                  <Input
                    id="pf-sku"
                    value={form.sku}
                    onChange={set("sku")}
                    onBlur={(e) => {
                      const v = e.target.value.trim().toUpperCase();
                      if (v && v !== lookup.code && v !== editing?.sku.toUpperCase()) applyBarcode(v);
                    }}
                    className="font-mono uppercase"
                    placeholder="6001234567890"
                    {...inv("sku")}
                  />
                  <Button type="button" variant="outline" size="icon" onClick={() => setScanOpen(true)} title="Scan barcode" aria-label="Scan barcode with camera">
                    <ScanLine />
                  </Button>
                  <Button type="button" variant="outline" size="icon" onClick={generateSku} title="Generate SKU" aria-label="Generate SKU">
                    <Wand2 />
                  </Button>
                </div>
                {duplicate && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-warning-border bg-warning-soft px-2.5 py-1.5 text-xs text-warning">
                    <span>This barcode belongs to <strong>{duplicate.name}</strong>.</span>
                    <button type="button" className="font-medium underline underline-offset-2" onClick={() => openProductForm(duplicate.id)}>
                      Edit it instead
                    </button>
                  </div>
                )}
                {lookup.state === "looking" && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Loader2 className="size-3 animate-spin" /> Looking up this barcode…
                  </p>
                )}
                {lookup.state === "found" && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-success">
                    <Sparkles className="size-3" /> Filled in from Open Food Facts. Check the details.
                  </p>
                )}
                {lookup.state === "none" && (
                  <p className="mt-1.5 text-xs text-muted-foreground">Not found in the product database. Fill in the details below.</p>
                )}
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
                <Field label="Minimum stock" htmlFor="pf-minStock" required error={err("minStock")} hint="Warn me when stock falls to this">
                  <Input id="pf-minStock" inputMode="numeric" type="number" min={0} step={1} value={form.minStock} onChange={set("minStock")} className="tabular" {...inv("minStock")} />
                </Field>
                <Field label="Delivery time (days)" htmlFor="pf-leadTimeDays" required error={err("leadTimeDays")} hint="Days from ordering to delivery">
                  <Input id="pf-leadTimeDays" inputMode="numeric" type="number" min={0} max={120} step={1} value={form.leadTimeDays} onChange={set("leadTimeDays")} className="tabular" {...inv("leadTimeDays")} />
                </Field>
                <Field label="Supplier" htmlFor="pf-supplier" className="sm:col-span-2">
                  <Input id="pf-supplier" list="pf-supplier-list" value={form.supplier} onChange={set("supplier")} placeholder="Who you buy from" />
                  <datalist id="pf-supplier-list">
                    {suppliers.map((s) => <option key={s} value={s} />)}
                  </datalist>
                </Field>
                <Field
                  label="Roughly how many sell per day?"
                  htmlFor="pf-expectedDailySales"
                  error={err("expectedDailySales")}
                  hint="Optional. Used as an estimate until sales are recorded."
                >
                  <Input id="pf-expectedDailySales" inputMode="decimal" type="number" min={0} step="0.1" value={form.expectedDailySales} onChange={set("expectedDailySales")} className="tabular" placeholder="0" {...inv("expectedDailySales")} />
                </Field>
              </div>
            </section>

          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeProductForm}>Cancel</Button>
            <Button type="submit" loading={saving} disabled={photoBusy}>{editing ? "Save changes" : "Add product"}</Button>
          </DialogFooter>
        </form>
        <BarcodeScannerDialog open={scanOpen} onOpenChange={setScanOpen} onDetected={applyBarcode} />
      </DialogContent>
  );
}
