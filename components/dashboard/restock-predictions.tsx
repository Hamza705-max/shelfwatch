"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Truck } from "lucide-react";
import { OrderListDialog } from "@/components/orders/order-list-dialog";
import { useInventory } from "@/context/inventory-context";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, Segmented, Skeleton } from "@/components/ui/primitives";
import { ConfidenceIndicator, ProductAvatar, UrgencyBadge } from "@/components/inventory/status";
import { URGENCY_RANK, type Urgency } from "@/lib/forecast";
import { cn, formatDate, formatDays } from "@/lib/utils";

type Filter = "all" | Exclude<Urgency, "healthy">;

export function RestockPredictions() {
  const { products, forecasts, status, openStockAction, viewProduct } = useInventory();
  const [filter, setFilter] = useState<Filter>("all");
  const [ordersOpen, setOrdersOpen] = useState(false);

  const rows = useMemo(() => {
    return products
      .map((p) => ({ p, f: forecasts.get(p.id)! }))
      .filter(({ f }) => f && f.urgency !== "healthy")
      .sort(
        (a, b) =>
          URGENCY_RANK[a.f.urgency] - URGENCY_RANK[b.f.urgency] ||
          (a.f.daysRemaining ?? 999) - (b.f.daysRemaining ?? 999)
      );
  }, [products, forecasts]);

  const counts = {
    critical: rows.filter((r) => r.f.urgency === "critical").length,
    high: rows.filter((r) => r.f.urgency === "high").length,
    medium: rows.filter((r) => r.f.urgency === "medium").length,
  };
  const visible = filter === "all" ? rows : rows.filter((r) => r.f.urgency === filter);

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader
        title="Restocking predictions"
        description="Products forecast to run out within 10 days, based on recent sales."
        action={
          <>
            <Segmented
              size="sm"
              label="Filter by urgency"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All", count: rows.length },
                { value: "critical", label: "Critical", count: counts.critical },
                { value: "high", label: "High", count: counts.high },
                { value: "medium", label: "Medium", count: counts.medium },
              ]}
            />
            {rows.length > 0 && (
              <Button size="sm" onClick={() => setOrdersOpen(true)}>
                <Truck /> Order list
              </Button>
            )}
          </>
        }
      />
      <OrderListDialog open={ordersOpen} onOpenChange={setOrdersOpen} />

      {status === "loading" ? (
        <div className="space-y-2 px-5 pb-5">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10" />)}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          compact
          icon={CheckCircle2}
          title={filter === "all" ? "Nothing is running low" : `No ${filter} items`}
          description="Every product has more than 10 days of stock at its current sales rate."
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-y bg-muted/40 text-left text-xs text-muted-foreground">
                  <th className="px-5 py-2 font-medium">Product</th>
                  <th className="px-3 py-2 text-right font-medium">Stock</th>
                  <th className="px-3 py-2 text-right font-medium">Avg / day</th>
                  <th className="px-3 py-2 text-right font-medium">Days left</th>
                  <th className="px-3 py-2 font-medium">Runs out</th>
                  <th className="px-3 py-2 text-right font-medium">Reorder</th>
                  <th className="px-3 py-2 font-medium">Confidence</th>
                  <th className="px-3 py-2 font-medium">Urgency</th>
                  <th className="px-5 py-2"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visible.slice(0, 8).map(({ p, f }) => (
                  <tr key={p.id} className="group transition-colors hover:bg-muted/40">
                    <td className="max-w-56 px-5 py-2.5">
                      <button onClick={() => viewProduct(p.id)} className="flex min-w-0 items-center gap-2.5 text-left">
                        <ProductAvatar product={p} size="sm" />
                        <span className="truncate font-medium group-hover:underline group-hover:underline-offset-2">{p.name}</span>
                      </button>
                    </td>
                    <td className={cn("tabular px-3 py-2.5 text-right font-medium", p.quantity === 0 && "text-critical")}>{p.quantity}</td>
                    <td className="tabular px-3 py-2.5 text-right text-muted-foreground">
                      {f.demandRate > 0 ? f.demandRate : "—"}
                      {f.basis === "owner_estimate" && <span className="text-subtle-foreground">*</span>}
                    </td>
                    <td className="tabular px-3 py-2.5 text-right font-medium">{formatDays(f.daysRemaining)}</td>
                    <td className="tabular px-3 py-2.5 text-muted-foreground">
                      {f.daysRemaining === 0 ? "Sold out" : f.stockoutDate ? formatDate(f.stockoutDate) : "—"}
                    </td>
                    <td className="tabular px-3 py-2.5 text-right font-medium">{f.recommendedOrderQty || "—"}</td>
                    <td className="px-3 py-2.5"><ConfidenceIndicator forecast={f} /></td>
                    <td className="px-3 py-2.5"><UrgencyBadge urgency={f.urgency} /></td>
                    <td className="px-5 py-2.5 text-right">
                      <Button size="xs" variant="outline" onClick={() => openStockAction(p.id, "restock", f.recommendedOrderQty || undefined)}>
                        Restock
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile list */}
          <ul className="divide-y border-t md:hidden">
            {visible.slice(0, 6).map(({ p, f }) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => viewProduct(p.id)} className="min-w-0 flex-1 text-left">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-medium">{p.name}</span>
                    <UrgencyBadge urgency={f.urgency} />
                  </div>
                  <p className="tabular mt-0.5 text-xs text-muted-foreground">
                    {p.quantity} left · {formatDays(f.daysRemaining)}
                    {f.stockoutDate && f.daysRemaining ? ` · ${formatDate(f.stockoutDate)}` : ""}
                    {f.recommendedOrderQty ? ` · order ${f.recommendedOrderQty}` : ""}
                  </p>
                </button>
                <Button size="xs" variant="outline" onClick={() => openStockAction(p.id, "restock", f.recommendedOrderQty || undefined)}>
                  Restock
                </Button>
              </li>
            ))}
          </ul>

          <div className="mt-auto flex items-center justify-between gap-3 border-t px-5 py-2.5 text-xs text-muted-foreground">
            <span>
              {rows.some((r) => r.f.isEstimate) && "* Estimates where sales history is limited. "}
              Showing {Math.min(visible.length, 8)} of {visible.length}
            </span>
            <Link href="/products?sort=urgency" className="inline-flex items-center gap-1 font-medium text-foreground hover:underline">
              All products <ArrowRight className="size-3" />
            </Link>
          </div>
        </>
      )}
    </Card>
  );
}
