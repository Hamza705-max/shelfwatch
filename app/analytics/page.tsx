"use client";

import { PageHeader } from "@/components/layout/page-header";
import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";
import { Card, CardContent } from "@/components/ui/card";
import { useProducts } from "@/hooks/use-products";
import { formatCurrency } from "@/lib/utils";

export default function AnalyticsPage() {
  const { products, loaded, stats, activities } = useProducts();

  const activityByDay = activities.slice(0, 20).reduce<Record<string, number>>(
    (acc, a) => {
      const day = new Date(a.timestamp).toLocaleDateString();
      acc[day] = (acc[day] || 0) + 1;
      return acc;
    },
    {}
  );
  const busiestDay = Object.entries(activityByDay).sort(
    (a, b) => b[1] - a[1]
  )[0];

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Analytics"
        description="Deep dive into inventory value, category mix, and product performance."
      />

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total value", value: formatCurrency(stats.inventoryValue) },
          { label: "Total units", value: stats.totalUnits.toString() },
          { label: "Avg per SKU", value: formatCurrency(
              stats.totalProducts
                ? stats.inventoryValue / stats.totalProducts
                : 0
            ) },
          {
            label: "Activity today",
            value: busiestDay ? `${busiestDay[1]} actions` : "—",
          },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="p-4 sm:p-5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {item.label}
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums sm:text-xl">
                {item.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <AnalyticsDashboard products={products} loaded={loaded} />
    </div>
  );
}
