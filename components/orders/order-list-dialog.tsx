"use client";

import { useMemo, useState } from "react";
import { Check, ClipboardCopy, MessageCircle, PackageCheck, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import { useInventory } from "@/context/inventory-context";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { EmptyState, Segmented } from "@/components/ui/primitives";
import { useMoney } from "@/components/inventory/status";
import { purchasePlan } from "@/lib/analytics";
import { ValidationError } from "@/lib/domain";
import { formatDate } from "@/lib/utils";

const NO_SUPPLIER = "No supplier set";

/**
 * Turns restock recommendations into order lists per supplier that can be
 * shared on WhatsApp or copied, and received in one tap when they arrive.
 */
export function OrderListDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <OrderListBody onClose={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function OrderListBody({ onClose }: { onClose: () => void }) {
  const { products, forecasts, store, settings, recordBatch } = useInventory();
  const money = useMoney();
  // Start from how often the shop orders (Settings → Inventory).
  const [days, setDays] = useState<"7" | "14" | "30">(() => {
    const cycle = settings?.orderCycleDays ?? 7;
    return cycle >= 21 ? "30" : cycle >= 10 ? "14" : "7";
  });
  // Owner's edits to the suggested quantities, by product id.
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [received, setReceived] = useState<Set<string>>(new Set());

  const groups = useMemo(() => {
    const plan = purchasePlan(products, forecasts, Number(days));
    const map = new Map<string, { productId: string; name: string; sku: string; qty: number; cost: number }[]>();
    for (const row of plan) {
      const qty = edits[row.product.id] ?? row.orderQty;
      if (qty <= 0) continue;
      const key = row.product.supplier.trim() || NO_SUPPLIER;
      const list = map.get(key) ?? [];
      list.push({ productId: row.product.id, name: row.product.name, sku: row.product.sku, qty, cost: qty * row.product.costPrice });
      map.set(key, list);
    }
    return [...map.entries()]
      .map(([supplier, lines]) => ({ supplier, lines: lines.sort((a, b) => a.name.localeCompare(b.name)), cost: lines.reduce((s, l) => s + l.cost, 0) }))
      .filter((g) => !received.has(g.supplier))
      .sort((a, b) => (a.supplier === NO_SUPPLIER ? 1 : b.supplier === NO_SUPPLIER ? -1 : a.supplier.localeCompare(b.supplier)));
  }, [products, forecasts, days, edits, received]);

  const grandTotal = groups.reduce((s, g) => s + g.cost, 0);

  const message = (g: (typeof groups)[number]) =>
    [
      `Order from ${store?.name ?? "our shop"} (${formatDate(new Date(), true)})`,
      g.supplier !== NO_SUPPLIER ? `To: ${g.supplier}` : "",
      "",
      ...g.lines.map((l) => `• ${l.qty} × ${l.name} (${l.sku})`),
      "",
      store?.phone ? `Call: ${store.phone}` : "",
      "Thank you",
    ]
      .filter((line, i, all) => line !== "" || (all[i - 1] ?? "") !== "")
      .join("\n")
      .trim();

  const copy = async (g: (typeof groups)[number]) => {
    try {
      await navigator.clipboard.writeText(message(g));
      toast.success("Order copied. Paste it into a message or email.");
    } catch {
      toast.error("Couldn't copy. Select the order and copy it manually.");
    }
  };

  const receive = async (g: (typeof groups)[number]) => {
    setBusy(g.supplier);
    try {
      const change = await recordBatch({
        type: "restock",
        items: g.lines.map((l) => ({ productId: l.productId, quantity: l.qty })),
        note: g.supplier !== NO_SUPPLIER ? `Delivery from ${g.supplier}` : "Delivery",
      });
      setReceived((r) => new Set(r).add(g.supplier));
      toast.success(`Received ${change.units} items${g.supplier !== NO_SUPPLIER ? ` from ${g.supplier}` : ""}. Stock updated.`);
    } catch (e) {
      if (e instanceof ValidationError) toast.error(Object.values(e.fields)[0]);
    } finally {
      setBusy(null);
    }
  };

  return (
    <DialogContent
      size="lg"
      title="Order list"
      description="What to buy to last the next few days, grouped by supplier. Change any quantity before you send it."
    >
      <DialogBody className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            size="sm"
            label="How many days the order should last"
            value={days}
            onChange={(v) => {
              setDays(v);
              setEdits({});
            }}
            options={[
              { value: "7", label: "1 week" },
              { value: "14", label: "2 weeks" },
              { value: "30", label: "1 month" },
            ]}
          />
          {groups.length > 0 && (
            <p className="tabular text-[13px] text-muted-foreground">
              Estimated cost <span className="font-semibold text-foreground">{money(grandTotal)}</span>
            </p>
          )}
        </div>

        {groups.length === 0 ? (
          <EmptyState
            compact
            icon={received.size ? Check : Truck}
            title={received.size ? "All orders received" : "Nothing to order"}
            description={received.size ? "Stock has been updated." : "Your stock covers this period. Try a longer period or check again after more sales."}
          />
        ) : (
          groups.map((g) => (
            <section key={g.supplier} className="rounded-lg border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2.5">
                <h3 className="flex items-center gap-2 text-[13.5px] font-semibold">
                  <Truck className="size-4 text-muted-foreground" /> {g.supplier}
                </h3>
                <span className="tabular text-[13px] text-muted-foreground">{money(g.cost)}</span>
              </div>
              <ul className="divide-y">
                {g.lines.map((l) => (
                  <li key={l.productId} className="flex items-center gap-3 px-4 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">{l.name}</span>
                      <span className="block font-mono text-[11px] text-muted-foreground">{l.sku}</span>
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={l.qty}
                      onChange={(e) => setEdits((x) => ({ ...x, [l.productId]: Math.max(1, Math.trunc(Number(e.target.value) || 1)) }))}
                      className="tabular h-8 w-16 rounded-md border border-input bg-card text-center text-sm"
                      aria-label={`Quantity of ${l.name} to order`}
                    />
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => setEdits((x) => ({ ...x, [l.productId]: 0 }))}
                      aria-label={`Remove ${l.name} from the order`}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2 border-t px-4 py-3">
                <Button asChild size="sm">
                  <a href={`https://wa.me/?text=${encodeURIComponent(message(g))}`} target="_blank" rel="noreferrer">
                    <MessageCircle /> Send on WhatsApp
                  </a>
                </Button>
                <Button size="sm" variant="outline" onClick={() => copy(g)}>
                  <ClipboardCopy /> Copy
                </Button>
                <Button size="sm" variant="outline" className="sm:ml-auto" onClick={() => receive(g)} loading={busy === g.supplier} disabled={!!busy}>
                  <PackageCheck /> Mark as received
                </Button>
              </div>
            </section>
          ))
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Close</Button>
      </DialogFooter>
    </DialogContent>
  );
}
