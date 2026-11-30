"use client";

import { useState } from "react";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { useInventory, type StockActionType } from "@/context/inventory-context";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { Segmented } from "@/components/ui/primitives";
import { ValidationError } from "@/lib/domain";
import { cn, formatDays } from "@/lib/utils";
import { ProductAvatar, useMoney } from "./status";

const ADJUST_REASONS = ["Stock count correction", "Damaged", "Expired", "Theft or loss", "Returned by customer", "Other"];

export function StockActionDialog() {
  const { stockAction, closeStockAction, products } = useInventory();
  const exists = !!stockAction && products.some((p) => p.id === stockAction.productId);
  return (
    <Dialog open={exists} onOpenChange={(o) => !o && closeStockAction()}>
      {exists && <StockActionForm key={`${stockAction.productId}:${stockAction.type}:${stockAction.quantity ?? ""}`} />}
    </Dialog>
  );
}

function StockActionForm() {
  const { stockAction, closeStockAction, products, forecasts, recordMovement } = useInventory();
  const money = useMoney();
  const product = products.find((p) => p.id === stockAction!.productId)!;
  const forecast = forecasts.get(product.id);

  const [type, setType] = useState<StockActionType>(stockAction!.type);
  const [qty, setQty] = useState(String(stockAction!.quantity ?? 1));
  const [direction, setDirection] = useState<"add" | "remove">("remove");
  const [reason, setReason] = useState(ADJUST_REASONS[0]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const n = Math.trunc(Number(qty));
  const valid = Number.isFinite(n) && n > 0;
  const delta = !valid ? 0 : type === "sale" ? -n : type === "restock" ? n : direction === "add" ? n : -n;
  const after = product.quantity + delta;
  const daysAfter = forecast && forecast.demandRate > 0 ? Math.max(0, after) / forecast.demandRate : null;
  const step = (d: number) => setQty(String(Math.max(1, (valid ? n : 0) + d)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return setError("Enter a whole number above 0");
    if (after < 0) return setError(`Only ${product.quantity} in stock`);
    setSaving(true);
    setError(null);
    try {
      await recordMovement({
        productId: product.id,
        type,
        quantity: type === "adjustment" ? delta : n,
        note: type === "adjustment" ? [reason, note].filter(Boolean).join(": ") : note,
      });
      closeStockAction();
    } catch (err) {
      if (err instanceof ValidationError) setError(Object.values(err.fields)[0]);
    } finally {
      setSaving(false);
    }
  };

  const suggestions =
    type === "restock"
      ? [forecast?.recommendedOrderQty, product.minStock, 12, 24].filter((v, i, a): v is number => !!v && v > 0 && a.indexOf(v) === i).slice(0, 4)
      : type === "sale"
        ? [1, 2, 5, 10].filter((v) => v <= product.quantity)
        : [];

  return (
      <DialogContent size="sm" title="Update stock" description="Every change is saved to the product's history.">
        <form onSubmit={submit} noValidate>
          <DialogBody className="space-y-4">
            <div className="flex items-center gap-3 rounded-md border bg-muted/40 p-2.5">
              <ProductAvatar product={product} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{product.name}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{product.sku}</p>
              </div>
              <div className="text-right">
                <p className="tabular text-sm font-semibold">{product.quantity}</p>
                <p className="text-[11px] text-muted-foreground">in stock</p>
              </div>
            </div>

            <Segmented
              label="Type of change"
              className="w-full [&>button]:flex-1 [&>button]:justify-center"
              value={type}
              onChange={(v) => {
                setType(v);
                setError(null);
                if (v === "restock" && forecast?.recommendedOrderQty) setQty(String(forecast.recommendedOrderQty));
              }}
              options={[
                { value: "restock", label: "Receive stock" },
                { value: "sale", label: "Record sale" },
                { value: "adjustment", label: "Adjust" },
              ]}
            />

            {type === "adjustment" && (
              <div className="grid grid-cols-2 gap-3">
                <Segmented
                  label="Direction"
                  className="col-span-2 w-full [&>button]:flex-1 [&>button]:justify-center"
                  value={direction}
                  onChange={setDirection}
                  options={[
                    { value: "remove", label: "Remove units" },
                    { value: "add", label: "Add units" },
                  ]}
                />
                <Field label="Reason" htmlFor="sa-reason" className="col-span-2">
                  <NativeSelect id="sa-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
                    {ADJUST_REASONS.map((r) => <option key={r}>{r}</option>)}
                  </NativeSelect>
                </Field>
              </div>
            )}

            <Field label="Quantity" htmlFor="sa-qty" error={error ?? undefined}>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" onClick={() => step(-1)} aria-label="Decrease"><Minus /></Button>
                <Input
                  id="sa-qty"
                  inputMode="numeric"
                  type="number"
                  min={1}
                  step={1}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="tabular text-center text-base font-semibold"
                  aria-invalid={!!error}
                  autoFocus
                />
                <Button type="button" variant="outline" size="icon" onClick={() => step(1)} aria-label="Increase"><Plus /></Button>
              </div>
              {suggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {suggestions.map((s) => (
                    <button
                      type="button"
                      key={s}
                      onClick={() => setQty(String(s))}
                      className={cn(
                        "tabular rounded-full border px-2 py-0.5 text-xs transition-colors hover:bg-muted",
                        n === s && "border-primary bg-primary-soft text-primary-soft-foreground"
                      )}
                    >
                      {s}
                      {type === "restock" && s === forecast?.recommendedOrderQty && " · recommended"}
                    </button>
                  ))}
                </div>
              )}
            </Field>

            {type !== "adjustment" && (
              <Field label="Note" htmlFor="sa-note">
                <Input id="sa-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === "restock" ? "e.g. Invoice #1042" : "Optional"} maxLength={200} />
              </Field>
            )}
            {type === "adjustment" && reason === "Other" && (
              <Field label="Details" htmlFor="sa-note2">
                <Input id="sa-note2" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
              </Field>
            )}

            <div className="flex items-center justify-between rounded-md border px-3 py-2.5 text-[13px]">
              <span className="text-muted-foreground">Stock after</span>
              <span className="tabular flex items-center gap-2 font-medium">
                {product.quantity}
                <ArrowRight className="size-3.5 text-subtle-foreground" />
                <span className={cn(after < 0 && "text-critical", after >= 0 && after <= product.minStock && "text-warning")}>{after}</span>
                {daysAfter !== null && after >= 0 && (
                  <span className="font-normal text-muted-foreground">· {formatDays(daysAfter)}</span>
                )}
              </span>
            </div>
            {type === "sale" && valid && (
              <p className="text-xs text-muted-foreground">Sale value {money(n * product.sellingPrice)}</p>
            )}
            {type === "restock" && valid && (
              <p className="text-xs text-muted-foreground">Purchase cost {money(n * product.costPrice)}{product.supplier && ` from ${product.supplier}`}</p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeStockAction}>Cancel</Button>
            <Button type="submit" loading={saving} disabled={!valid || after < 0}>
              {type === "restock" ? "Receive stock" : type === "sale" ? "Record sale" : "Save adjustment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
  );
}
