"use client";

import Link from "next/link";
import { Package, Bell, BarChart3, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProducts } from "@/hooks/use-products";

export function QuickActions() {
  const { exportCsv, stats } = useProducts();

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
      <Button variant="outline" className="h-auto min-h-[72px] flex-col gap-2 py-3" asChild>
        <Link href="/products">
          <Package className="h-5 w-5 text-primary" />
          <span className="text-xs font-semibold">Products</span>
        </Link>
      </Button>
      <Button variant="outline" className="h-auto min-h-[72px] flex-col gap-2 py-3 relative" asChild>
        <Link href="/alerts">
          <Bell className="h-5 w-5 text-amber-600" />
          <span className="text-xs font-semibold">Alerts</span>
          {stats.lowStockCount + stats.outOfStockCount > 0 && (
            <span className="absolute top-2 right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
              {stats.lowStockCount + stats.outOfStockCount}
            </span>
          )}
        </Link>
      </Button>
      <Button variant="outline" className="h-auto min-h-[72px] flex-col gap-2 py-3" asChild>
        <Link href="/analytics">
          <BarChart3 className="h-5 w-5 text-blue-600" />
          <span className="text-xs font-semibold">Analytics</span>
        </Link>
      </Button>
      <Button
        variant="outline"
        className="h-auto min-h-[72px] flex-col gap-2 py-3"
        onClick={exportCsv}
      >
        <Download className="h-5 w-5 text-emerald-600" />
        <span className="text-xs font-semibold">Export CSV</span>
      </Button>
    </div>
  );
}
