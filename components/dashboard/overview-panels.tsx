"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  History,
  MinusCircle,
  PackagePlus,
  Pencil,
  Plus,
  ShoppingCart,
  Sparkles,
  Trash2,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, ProgressBar, Skeleton } from "@/components/ui/primitives";
import { useMoney } from "@/components/inventory/status";
import { deadStock, lastDays, productSales } from "@/lib/analytics";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { ActivityType } from "@/types";

export function StockOverview() {
  const { stats, status } = useInventory();
  const total = Math.max(1, stats.totalProducts);
  const segments = [
    { key: "in", label: "In stock", value: stats.inStock, color: "bg-success", href: "/products?status=in_stock" },
    { key: "low", label: "Low stock", value: stats.lowStock, color: "bg-warning", href: "/products?status=low" },
    { key: "out", label: "Out of stock", value: stats.outOfStock, color: "bg-critical", href: "/products?status=out" },
  ];

  return (
    <Card>
      <CardHeader title="Stock overview" description="Products by stock level against their minimum." />
      <CardBody>
        {status === "loading" ? (
          <Skeleton className="h-24" />
        ) : (
          <>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={segments.map((s) => `${s.label}: ${s.value}`).join(", ")}>
              {segments.map((s) =>
                s.value > 0 ? (
                  <div key={s.key} className={cn(s.color, "h-full border-r-2 border-card last:border-r-0")} style={{ width: `${(s.value / total) * 100}%` }} />
                ) : null
              )}
            </div>
            <ul className="mt-4 space-y-1">
              {segments.map((s) => (
                <li key={s.key}>
                  <Link href={s.href} className="-mx-2 flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] transition-colors hover:bg-muted">
                    <span className={cn("size-2 rounded-full", s.color)} aria-hidden />
                    <span className="flex-1">{s.label}</span>
                    <span className="tabular font-medium">{s.value}</span>
                    <span className="tabular w-10 text-right text-xs text-muted-foreground">
                      {Math.round((s.value / total) * 100)}%
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardBody>
    </Card>
  );
}

export function InventoryHealth() {
  const { products, forecasts, snapshot, status, allAlerts } = useInventory();
  const money = useMoney();

  const health = useMemo(() => {
    if (products.length === 0) return null;
    const rows = productSales(products, snapshot?.movements ?? [], lastDays(30));
    const dead = deadStock(rows, 30);
    const totalValue = products.reduce((s, p) => s + p.quantity * p.costPrice, 0) || 1;
    const deadValue = dead.reduce((s, r) => s + r.product.quantity * r.product.costPrice, 0);
    const overstock = allAlerts.filter((a) => a.type === "overstock");
    const overstockValue = overstock.reduce((s, a) => s + a.product.quantity * a.product.costPrice, 0);
    const covered = products.filter((p) => {
      const f = forecasts.get(p.id);
      return f && p.quantity > 0 && (f.urgency === "healthy" || f.urgency === "medium");
    }).length;
    const coverShare = covered / products.length;
    const score = Math.round(
      100 * (0.6 * coverShare + 0.25 * (1 - deadValue / totalValue) + 0.15 * (1 - overstockValue / totalValue))
    );
    return { score, covered, dead, deadValue, overstock, overstockValue };
  }, [products, forecasts, snapshot?.movements, allAlerts]);

  const label = !health ? "" : health.score >= 80 ? "Healthy" : health.score >= 60 ? "Fair" : "Needs attention";
  const tone = !health ? "muted" : health.score >= 80 ? "success" : health.score >= 60 ? "warning" : "critical";

  return (
    <Card>
      <CardHeader title="Inventory health" description="How well your stock matches demand." />
      <CardBody>
        {status === "loading" ? (
          <Skeleton className="h-28" />
        ) : !health ? (
          <p className="text-[13px] text-muted-foreground">Add products to see a health score.</p>
        ) : (
          <>
            <div className="flex items-baseline gap-2">
              <span className="tabular text-3xl font-semibold tracking-tight">{health.score}</span>
              <span className="text-[13px] text-muted-foreground">/ 100</span>
              <span
                className={cn(
                  "ml-auto text-[13px] font-medium",
                  tone === "success" && "text-success",
                  tone === "warning" && "text-warning",
                  tone === "critical" && "text-critical"
                )}
              >
                {label}
              </span>
            </div>
            <ProgressBar value={health.score / 100} tone={tone as "success"} className="mt-2" label="Inventory health score" />
            <ul className="mt-4 space-y-2 text-[13px]">
              <li className="flex justify-between gap-3">
                <span className="text-muted-foreground">Stocked for 6+ days</span>
                <span className="tabular font-medium">{health.covered} of {products.length}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span className="text-muted-foreground">Dead stock (no sales 30 days)</span>
                <span className="tabular font-medium">
                  {health.dead.length ? `${health.dead.length} · ${money(health.deadValue, { decimals: false })}` : "None"}
                </span>
              </li>
              <li className="flex justify-between gap-3">
                <span className="text-muted-foreground">Overstocked</span>
                <span className="tabular font-medium">
                  {health.overstock.length ? `${health.overstock.length} · ${money(health.overstockValue, { decimals: false })}` : "None"}
                </span>
              </li>
            </ul>
          </>
        )}
      </CardBody>
    </Card>
  );
}

export function FastMovers() {
  const { products, forecasts, status, viewProduct } = useInventory();
  const rows = useMemo(
    () =>
      products
        .map((p) => ({ p, f: forecasts.get(p.id)! }))
        .filter(({ f }) => f && f.basis === "history" && f.demandRate > 0)
        .sort((a, b) => b.f.demandRate - a.f.demandRate)
        .slice(0, 5),
    [products, forecasts]
  );
  const max = rows[0]?.f.demandRate ?? 1;

  return (
    <Card>
      <CardHeader
        title="Fast-moving products"
        description="Highest sales rate, last 28 days."
        action={
          <Link href="/analytics" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
            Analytics <ArrowRight className="size-3" />
          </Link>
        }
      />
      <CardBody>
        {status === "loading" ? (
          <Skeleton className="h-40" />
        ) : rows.length === 0 ? (
          <EmptyState compact icon={TrendingUp} title="No sales yet" description="Record sales to see your best sellers." />
        ) : (
          <ol className="space-y-3">
            {rows.map(({ p, f }, i) => (
              <li key={p.id}>
                <button onClick={() => viewProduct(p.id)} className="group w-full text-left">
                  <div className="mb-1.5 flex items-center gap-2 text-[13px]">
                    <span className="tabular w-4 text-xs text-subtle-foreground">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-medium group-hover:underline group-hover:underline-offset-2">{p.name}</span>
                    {f.trend !== null && Math.abs(f.trend) >= 0.15 && (
                      <span className={cn("tabular text-[11px] font-medium", f.trend > 0 ? "text-success" : "text-critical")}>
                        {f.trend > 0 ? "↑" : "↓"} {Math.round(Math.abs(f.trend) * 100)}%
                      </span>
                    )}
                    <span className="tabular text-muted-foreground">{f.demandRate}/day</span>
                  </div>
                  <div className="ml-6"><ProgressBar value={f.demandRate / max} label={`${p.name} sales rate`} /></div>
                </button>
              </li>
            ))}
          </ol>
        )}
      </CardBody>
    </Card>
  );
}

const ACTIVITY_ICON: Record<ActivityType, { icon: LucideIcon; cls: string }> = {
  product_added: { icon: Plus, cls: "text-primary" },
  product_updated: { icon: Pencil, cls: "text-muted-foreground" },
  product_deleted: { icon: Trash2, cls: "text-critical" },
  sale: { icon: ShoppingCart, cls: "text-foreground" },
  restock: { icon: PackagePlus, cls: "text-success" },
  adjustment: { icon: MinusCircle, cls: "text-warning" },
  system: { icon: Sparkles, cls: "text-muted-foreground" },
};

export function RecentActivity({ limit = 8 }: { limit?: number }) {
  const { snapshot, status, viewProduct, products } = useInventory();
  const items = (snapshot?.activities ?? []).slice(0, limit);
  const ids = new Set(products.map((p) => p.id));

  return (
    <Card>
      <CardHeader title="Recent activity" description="Sales, deliveries and changes to your stock." />
      {status === "loading" ? (
        <CardBody><Skeleton className="h-48" /></CardBody>
      ) : items.length === 0 ? (
        <EmptyState compact icon={History} title="No activity yet" description="Sales, deliveries and edits will show up here." />
      ) : (
        <ul className="pb-2">
          {items.map((a) => {
            const { icon: Icon, cls } = ACTIVITY_ICON[a.type] ?? ACTIVITY_ICON.system;
            const clickable = a.productId && ids.has(a.productId);
            const content = (
              <>
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border bg-card">
                  <Icon className={cn("size-3.5", cls)} />
                </span>
                <span className="min-w-0 flex-1 text-[13px] leading-snug">{a.message}</span>
                <span className="shrink-0 pt-0.5 text-[11px] text-subtle-foreground">{formatRelativeTime(a.createdAt)}</span>
              </>
            );
            return (
              <li key={a.id}>
                {clickable ? (
                  <button onClick={() => viewProduct(a.productId!)} className="flex w-full items-start gap-3 px-5 py-2 text-left transition-colors hover:bg-muted/50">
                    {content}
                  </button>
                ) : (
                  <div className="flex items-start gap-3 px-5 py-2">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

