"use client";

import Link from "next/link";
import { ArrowRight, AlertTriangle } from "lucide-react";
import { DashboardCharts } from "@/components/dashboard/charts";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { RestockPredictions } from "@/components/dashboard/restock-predictions";
import { StatCards } from "@/components/dashboard/stat-cards";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useProducts } from "@/hooks/use-products";

export default function DashboardPage() {
  const { products, activities, loaded, stats, lowStockProducts } =
    useProducts();

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Real-time overview of your shop inventory, alerts, and restock forecasts."
      >
        <Button asChild>
          <Link href="/products">
            Manage products
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </PageHeader>

      <StatCards stats={stats} loaded={loaded} />

      {loaded && lowStockProducts.length > 0 && (
        <div className="alert-pulse flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-100">
                Low stock alert
              </p>
              <p className="text-sm text-muted-foreground">
                {lowStockProducts.length} item
                {lowStockProducts.length !== 1 ? "s" : ""} need attention
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {lowStockProducts.slice(0, 5).map((p) => (
              <Badge key={p.id} variant="warning" className="font-medium">
                {p.name} · {p.quantity} left
              </Badge>
            ))}
            {lowStockProducts.length > 5 && (
              <Badge variant="outline">+{lowStockProducts.length - 5} more</Badge>
            )}
          </div>
        </div>
      )}

      <DashboardCharts products={products} loaded={loaded} />

      <div className="grid gap-5 lg:grid-cols-2">
        <RestockPredictions products={products} loaded={loaded} />
        <RecentActivity activities={activities} loaded={loaded} />
      </div>
    </div>
  );
}
