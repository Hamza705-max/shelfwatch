"use client";

import Link from "next/link";
import { ArrowRight, AlertTriangle } from "lucide-react";
import { DashboardCharts } from "@/components/dashboard/charts";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { RestockPredictions } from "@/components/dashboard/restock-predictions";
import { StatCards } from "@/components/dashboard/stat-cards";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useProducts } from "@/hooks/use-products";

export default function DashboardPage() {
  const { products, activities, loaded, stats, lowStockProducts } =
    useProducts();

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Dashboard"
        description="Overview of inventory health, forecasts, and recent changes."
      >
        <Button asChild className="w-full sm:w-auto">
          <Link href="/products">
            Manage products
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </PageHeader>

      <QuickActions />

      <StatCards stats={stats} loaded={loaded} />

      {loaded && lowStockProducts.length > 0 && (
        <div className="alert-pulse rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-amber-900 dark:text-amber-100">
                  {stats.lowStockCount} low · {stats.outOfStockCount} out of stock
                </p>
                <p className="text-sm text-muted-foreground">
                  Review alerts to restock before shelves empty
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild className="shrink-0">
              <Link href="/alerts">View alerts</Link>
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {lowStockProducts.slice(0, 4).map((p) => (
              <Badge key={p.id} variant="warning">
                {p.name} · {p.quantity}
              </Badge>
            ))}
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
