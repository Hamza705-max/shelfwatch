"use client";

import Link from "next/link";
import { AlertTriangle, Boxes, PackageX, Package, Wallet } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { useMoney } from "@/components/inventory/status";
import { Skeleton } from "@/components/ui/primitives";
import { cn, formatNumber } from "@/lib/utils";

export function KpiCards() {
  const { stats, status, settings } = useInventory();
  const money = useMoney();
  const method = settings?.valuationMethod ?? "cost";

  const cards = [
    {
      label: "Total products",
      value: formatNumber(stats.totalProducts),
      sub: `${stats.inStock} in stock`,
      icon: Package,
      href: "/products",
    },
    {
      label: "Stock units",
      value: formatNumber(stats.totalUnits),
      sub: "Units on hand",
      icon: Boxes,
      href: "/products?sort=stock-desc",
    },
    {
      label: "Inventory value",
      value: money(stats.inventoryValue, { decimals: false }),
      sub: method === "cost" ? `At cost · ${money(stats.retailValue, { compact: true })} retail` : "At selling price",
      icon: Wallet,
      href: "/analytics",
    },
    {
      label: "Low stock",
      value: formatNumber(stats.lowStock),
      sub: stats.lowStock ? "Below minimum level" : "All above minimum",
      icon: AlertTriangle,
      href: "/products?status=low",
      tone: stats.lowStock ? "warning" : undefined,
    },
    {
      label: "Out of stock",
      value: formatNumber(stats.outOfStock),
      sub: stats.outOfStock ? "Losing sales now" : "Nothing sold out",
      icon: PackageX,
      href: "/products?status=out",
      tone: stats.outOfStock ? "critical" : undefined,
    },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {cards.map((c, i) => (
        <Link
          key={c.label}
          href={c.href}
          className={cn(
            "group rounded-lg border bg-card p-4 shadow-card transition-colors hover:border-border-strong",
            i === 0 && "col-span-2 md:col-span-1"
          )}
        >
          <div className="flex items-center justify-between">
            <p className="text-[13px] text-muted-foreground">{c.label}</p>
            <c.icon
              className={cn(
                "size-4",
                "tone" in c && c.tone === "critical" ? "text-critical" : "tone" in c && c.tone === "warning" ? "text-warning" : "text-subtle-foreground"
              )}
            />
          </div>
          {status === "loading" ? (
            <Skeleton className="mt-2 h-7 w-24" />
          ) : (
            <p
              className={cn(
                "tabular mt-1.5 text-2xl font-semibold tracking-tight",
                "tone" in c && c.tone === "critical" && "text-critical",
                "tone" in c && c.tone === "warning" && "text-warning"
              )}
            >
              {c.value}
            </p>
          )}
          <p className="mt-1 truncate text-xs text-muted-foreground">{status === "loading" ? " " : c.sub}</p>
        </Link>
      ))}
    </div>
  );
}
