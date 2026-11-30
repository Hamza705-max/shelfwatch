"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Info, MinusCircle, PackagePlus, Pencil, ShoppingCart, SlidersHorizontal, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { Dialog, SheetContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DAY_MS, ORDER_CYCLE_DAYS, dailySalesSeries, startOfDay } from "@/lib/forecast";

import { cn, formatDate, formatDateTime, formatDays } from "@/lib/utils";
import { ConfidenceIndicator, ProductAvatar, StockStatusBadge, UrgencyBadge, useMoney } from "./status";

const MOVE_LABEL = { sale: "Sale", restock: "Received", adjustment: "Adjustment", initial: "Opening stock" } as const;

export function ProductDetailSheet() {
  const { detailProductId, closeProduct, products, forecasts, snapshot, openStockAction, openProductForm, deleteProducts, settings } = useInventory();
  const money = useMoney();
  const [confirm, setConfirm] = useState(false);
  const product = products.find((p) => p.id === detailProductId);
  const f = product ? forecasts.get(product.id) : undefined;

  const moves = useMemo(
    () =>
      (snapshot?.movements ?? [])
        .filter((m) => m.productId === detailProductId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [snapshot?.movements, detailProductId]
  );

  const chart = useMemo(() => {
    const series = dailySalesSeries(moves, 30);
    const start = startOfDay(new Date()).getTime() - 29 * DAY_MS;
    return series.map((units, i) => ({
      units,
      label: new Date(start + i * DAY_MS).toLocaleDateString("en-ZA", { day: "numeric", month: "short" }),
    }));
  }, [moves]);

  if (!product || !f) {
    return <Dialog open={false} />;
  }

  const margin = product.sellingPrice > 0 ? (product.sellingPrice - product.costPrice) / product.sellingPrice : 0;
  const stockCover = Math.min(1, product.quantity / Math.max(1, f.reorderPoint + f.recommendedOrderQty, product.minStock * 2));

  return (
    <>
      <Dialog open={!!detailProductId} onOpenChange={(o) => !o && closeProduct()}>
        <SheetContent
          title={product.name}
          description={
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs">{product.sku}</span>
              <span aria-hidden>·</span>
              <span>{product.category}</span>
              <StockStatusBadge status={f.stockStatus} />
            </span>
          }
        >
          <div className="flex flex-wrap gap-2 border-b px-5 py-3">
            <Button size="sm" onClick={() => openStockAction(product.id, "restock", f.recommendedOrderQty || undefined)}>
              <PackagePlus /> Receive stock
            </Button>
            <Button size="sm" variant="outline" onClick={() => openStockAction(product.id, "sale")} disabled={product.quantity <= 0}>
              <ShoppingCart /> Record sale
            </Button>
            <Button size="sm" variant="outline" onClick={() => openProductForm(product.id)}>
              <Pencil /> Edit
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label="More actions"><SlidersHorizontal /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => openStockAction(product.id, "adjustment")}>
                  <MinusCircle /> Adjust stock (damage, count…)
                </DropdownMenuItem>
                <DropdownMenuItem destructive onSelect={() => setConfirm(true)}>
                  <Trash2 /> Delete product
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
            <div className="flex items-start gap-3">
              <ProductAvatar product={product} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="tabular text-2xl font-semibold tracking-tight">{product.quantity}</span>
                  <span className="text-[13px] text-muted-foreground">units · min {product.minStock}</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", f.urgency === "critical" ? "bg-critical" : f.urgency === "high" ? "bg-warning" : f.urgency === "medium" ? "bg-caution" : "bg-success")}
                    style={{ width: `${Math.max(product.quantity > 0 ? 4 : 0, stockCover * 100)}%` }}
                  />
                </div>
                {product.description && <p className="mt-3 text-[13px] text-muted-foreground">{product.description}</p>}
              </div>
            </div>

            {/* Forecast */}
            <section className="rounded-lg border">
              <div className="flex items-center justify-between border-b px-4 py-2.5">
                <h3 className="text-[13px] font-semibold">Restock forecast</h3>
                <div className="flex items-center gap-2">
                  <UrgencyBadge urgency={f.urgency} />
                  <ConfidenceIndicator forecast={f} />
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-3">
                {[
                  ["Days remaining", formatDays(f.daysRemaining)],
                  ["Stockout date", f.stockoutDate ? (f.daysRemaining === 0 ? "Now" : formatDate(f.stockoutDate)) : "—"],
                  ["Avg daily sales", f.basis === "history" ? `${f.averageDailySales}` : f.basis === "owner_estimate" ? `${f.demandRate} (est.)` : "—"],
                  ["Reorder point", f.demandRate > 0 ? `${f.reorderPoint} units` : "—"],
                  ["Safety stock", f.demandRate > 0 ? `${f.safetyStock} units` : "—"],
                  ["Recommended order", f.recommendedOrderQty > 0 ? `${f.recommendedOrderQty} units` : "None"],
                ].map(([k, v]) => (
                  <div key={k} className="bg-card px-4 py-3">
                    <dt className="text-[11.5px] text-muted-foreground">{k}</dt>
                    <dd className="tabular mt-0.5 text-sm font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
                <Info className="mt-px size-3.5 shrink-0" />
                <p>
                  {f.explanation}
                  {f.trend !== null && Math.abs(f.trend) >= 0.1 && (
                    <span className={cn("ml-1 inline-flex items-center gap-0.5 font-medium", f.trend > 0 ? "text-success" : "text-critical")}>
                      {f.trend > 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                      {Math.round(Math.abs(f.trend) * 100)}% vs average
                    </span>
                  )}
                  {f.demandRate > 0 && (
                    <> Orders cover the {product.leadTimeDays}-day lead time plus {settings?.orderCycleDays ?? ORDER_CYCLE_DAYS} days until your next order and {settings?.safetyStockDays ?? 3} days of safety stock.</>
                  )}
                </p>
              </div>
            </section>

            {/* Sales chart */}
            <section>
              <div className="mb-2 flex items-baseline justify-between">
                <h3 className="text-[13px] font-semibold">Units sold · last 30 days</h3>
                <span className="tabular text-xs text-muted-foreground">{chart.reduce((s, d) => s + d.units, 0)} units</span>
              </div>
              {chart.every((d) => d.units === 0) ? (
                <p className="flex h-28 items-center justify-center rounded-lg border border-dashed text-[13px] text-muted-foreground">No sales recorded in the last 30 days</p>
              ) : (
              <div className="h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                    <XAxis dataKey="label" hide />
                    <Tooltip
                      cursor={{ fill: "hsl(var(--muted))" }}
                      content={({ active, payload }) =>
                        active && payload?.[0] ? (
                          <div className="rounded-md border bg-popover px-2 py-1 text-xs shadow-pop">
                            <span className="text-muted-foreground">{payload[0].payload.label}: </span>
                            <span className="tabular font-medium">{payload[0].value} sold</span>
                          </div>
                        ) : null
                      }
                    />
                    <Bar dataKey="units" fill="hsl(var(--chart-1))" radius={[2, 2, 0, 0]} maxBarSize={10} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              )}
            </section>

            {/* Details */}
            <section>
              <h3 className="mb-2 text-[13px] font-semibold">Details</h3>
              <dl className="divide-y rounded-lg border text-[13px]">
                {[
                  ["Selling price", money(product.sellingPrice)],
                  ["Cost price", money(product.costPrice)],
                  ["Margin", `${Math.round(margin * 100)}% · ${money(product.sellingPrice - product.costPrice)}`],
                  ["Stock value (cost)", money(product.quantity * product.costPrice)],
                  ["Supplier", product.supplier || "—"],
                  ["Lead time", `${product.leadTimeDays} day${product.leadTimeDays === 1 ? "" : "s"}`],
                  ["Added", formatDate(product.createdAt, true)],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 px-3.5 py-2">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="tabular text-right font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {/* History */}
            <section>
              <h3 className="mb-2 text-[13px] font-semibold">Stock history</h3>
              {moves.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">No stock movements yet.</p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {moves.slice(0, 12).map((m) => (
                    <li key={m.id} className="flex items-center gap-3 px-3.5 py-2 text-[13px]">
                      <span
                        className={cn(
                          "tabular w-12 shrink-0 text-right font-medium",
                          m.quantity < 0 ? "text-foreground" : "text-success"
                        )}
                      >
                        {m.quantity > 0 ? "+" : ""}
                        {m.quantity}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{MOVE_LABEL[m.type]}</span>
                        {m.note && <span className="text-muted-foreground"> · {m.note}</span>}
                      </span>
                      <span className="shrink-0 text-xs text-subtle-foreground">{formatDateTime(m.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {moves.length > 12 && (
                <p className="mt-2 text-xs text-muted-foreground">Showing the latest 12 of {moves.length} movements.</p>
              )}
            </section>
          </div>
        </SheetContent>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete ${product.name}?`}
        description="This removes the product and its full sales and stock history. This can't be undone."
        confirmLabel="Delete product"
        onConfirm={async () => {
          await deleteProducts([product.id]);
          closeProduct();
        }}
      />
    </>
  );
}
