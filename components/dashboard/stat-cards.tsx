"use client";

import {
  AlertTriangle,
  Boxes,
  DollarSign,
  Package,
  TrendingDown,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency } from "@/lib/utils";
import type { InventoryStats } from "@/types";

interface StatCardsProps {
  stats: InventoryStats;
  loaded: boolean;
}

const cards = [
  {
    key: "total",
    title: "Total Products",
    icon: Package,
    glow: "stat-glow-blue",
    iconBg: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    getValue: (s: InventoryStats) => s.totalProducts.toString(),
    description: "Active SKUs",
  },
  {
    key: "low",
    title: "Low Stock",
    icon: AlertTriangle,
    glow: "stat-glow-amber",
    iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    getValue: (s: InventoryStats) => s.lowStockCount.toString(),
    description: "Below threshold",
  },
  {
    key: "value",
    title: "Inventory Value",
    icon: DollarSign,
    glow: "stat-glow-emerald",
    iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    getValue: (s: InventoryStats) => formatCurrency(s.inventoryValue),
    description: "Total stock worth",
  },
    {
      key: "out",
      title: "Out of Stock",
      icon: TrendingDown,
      glow: "stat-glow-red",
      iconBg: "bg-red-500/10 text-red-600 dark:text-red-400",
      getValue: (s: InventoryStats) => s.outOfStockCount.toString(),
      description: "Restock now",
    },
    {
      key: "units",
      title: "Total Units",
      icon: Boxes,
      glow: "stat-glow-emerald",
      iconBg: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
      getValue: (s: InventoryStats) => s.totalUnits.toString(),
      description: "Items on shelves",
    },
] as const;

export function StatCards({ stats, loaded }: StatCardsProps) {
  if (!loaded) {
    return (
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="overflow-hidden">
            <CardContent className="flex gap-4 p-5">
              <Skeleton className="h-12 w-12 shrink-0 rounded-xl skeleton-shimmer" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-20 skeleton-shimmer" />
                <Skeleton className="h-7 w-16 skeleton-shimmer" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 sm:gap-4">
      {cards.map((card, i) => (
        <Card
          key={card.key}
          className={cn(
            "overflow-hidden border-0 transition-all duration-300 hover:-translate-y-1",
            card.glow,
            "animate-in fade-in slide-in-from-bottom-2 duration-500"
          )}
          style={{
            animationDelay: `${i * 75}ms`,
            animationFillMode: "backwards",
          }}
        >
          <CardContent className="flex items-center gap-4 p-5">
            <div
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
                card.iconBg
              )}
            >
              <card.icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {card.title}
              </p>
              <p className="mt-0.5 truncate text-2xl font-bold tracking-tight">
                {card.getValue(stats)}
              </p>
              <p className="text-xs text-muted-foreground">{card.description}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
