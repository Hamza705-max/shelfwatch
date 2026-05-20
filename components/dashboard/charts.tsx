"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, PieChart as PieChartIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getFastSellingProducts } from "@/lib/predictions";
import type { Product } from "@/types";

const CHART_COLORS = [
  "hsl(160 84% 39%)",
  "hsl(199 89% 48%)",
  "hsl(262 83% 58%)",
  "hsl(32 95% 44%)",
  "hsl(0 72% 51%)",
  "hsl(280 65% 60%)",
  "hsl(173 58% 39%)",
];

const tooltipStyle = {
  background: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "12px",
  boxShadow: "0 8px 24px -8px rgba(0,0,0,0.15)",
  fontSize: "13px",
};

interface DashboardChartsProps {
  products: Product[];
  loaded: boolean;
}

export function DashboardCharts({ products, loaded }: DashboardChartsProps) {
  const categoryData = Object.entries(
    products.reduce<Record<string, number>>((acc, p) => {
      acc[p.category] = (acc[p.category] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  const fastSelling = getFastSellingProducts(products, 5).map((p) => ({
    name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
    sales: p.averageDailySales,
  }));

  if (!loaded) {
    return (
      <div className="grid gap-5 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-5 w-44 skeleton-shimmer" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[300px] w-full rounded-xl skeleton-shimmer" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="animate-in fade-in duration-500">
        <CardHeader className="flex flex-row items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <PieChartIcon className="h-4 w-4" />
          </div>
          <CardTitle>Inventory by Category</CardTitle>
        </CardHeader>
        <CardContent>
          {categoryData.length === 0 ? (
            <EmptyChart message="Add products to see breakdown" />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={105}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {categoryData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card className="animate-in fade-in duration-500 delay-100">
        <CardHeader className="flex flex-row items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <BarChart3 className="h-4 w-4" />
          </div>
          <CardTitle>Fast-Selling Items</CardTitle>
        </CardHeader>
        <CardContent>
          {fastSelling.length === 0 ? (
            <EmptyChart message="No sales velocity data yet" />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={fastSelling} layout="vertical" margin={{ left: 4, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={88}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="sales"
                  name="Units / day"
                  fill="hsl(var(--primary))"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-[300px] flex-col items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">
      {message}
    </div>
  );
}
