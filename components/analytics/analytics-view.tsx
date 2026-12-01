"use client";

import { ConnectionError } from "@/components/inventory/connection-error";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Archive, LineChart as LineChartIcon, TrendingDown, TrendingUp, Truck } from "lucide-react";
import { OrderListDialog } from "@/components/orders/order-list-dialog";
import { useInventory } from "@/context/inventory-context";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, Segmented, Switch } from "@/components/ui/primitives";
import { ConfidenceIndicator, ProductAvatar, useMoney } from "@/components/inventory/status";
import {
  categoryPerformance,
  dailyRevenueSeries,
  deadStock,
  inventoryValue,
  lastDays,
  percentChange,
  previousPeriod,
  productSales,
  purchasePlan,
  salesSummary,
  stockTurnover,
} from "@/lib/analytics";
import { DAY_MS, ORDER_CYCLE_DAYS, stockoutsWithin } from "@/lib/forecast";
import { cn, formatDate, formatDays, formatNumber, formatPercent, formatRelativeTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BarList, ChartTooltip, Explainer, Metric } from "./chart-parts";

type Tab = "sales" | "inventory" | "forecast";
type Period = "7" | "30" | "90";

export function AnalyticsView() {
  const { status } = useInventory();
  const [tab, setTab] = useState<Tab>("sales");
  const [period, setPeriod] = useState<Period>("30");
  const [compare, setCompare] = useState(true);

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Sales performance, stock efficiency and what you'll need to buy."
        actions={
          tab !== "forecast" && (
            <>
              <Segmented
                label="Date range"
                value={period}
                onChange={setPeriod}
                options={[
                  { value: "7", label: "7 days" },
                  { value: "30", label: "30 days" },
                  { value: "90", label: "90 days" },
                ]}
              />
              {tab === "sales" && (
                <label className="flex cursor-pointer items-center gap-2 text-[13px] text-muted-foreground">
                  <Switch checked={compare} onCheckedChange={setCompare} aria-label="Compare to previous period" />
                  vs previous
                </label>
              )}
            </>
          )
        }
      />
      <div className="mb-5 border-b">
        <div className="-mb-px flex gap-5" role="tablist" aria-label="Analytics sections">
          {(
            [
              ["sales", "Sales"],
              ["inventory", "Inventory"],
              ["forecast", "Forecast & purchasing"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn(
                "border-b-2 pb-2.5 text-[13.5px] font-medium transition-colors",
                tab === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {status === "error" ? (
        <ConnectionError />
      ) : tab === "sales" ? (
        <SalesTab days={Number(period)} compare={compare} />
      ) : tab === "inventory" ? (
        <InventoryTab days={Number(period)} />
      ) : (
        <ForecastTab />
      )}
    </>
  );
}

function useData() {
  const { products, snapshot, forecasts, settings, status } = useInventory();
  return {
    products,
    movements: snapshot?.movements ?? [],
    forecasts,
    method: settings?.valuationMethod ?? "cost",
    loading: status === "loading",
  };
}

function SalesTab({ days, compare }: { days: number; compare: boolean }) {
  const { products, movements, loading, method } = useData();
  const money = useMoney();
  const [metric, setMetric] = useState<"revenue" | "units">("revenue");
  const range = useMemo(() => lastDays(days), [days]);

  const cur = useMemo(() => salesSummary(movements, products, range), [movements, products, range]);
  const prev = useMemo(() => salesSummary(movements, products, previousPeriod(range)), [movements, products, range]);
  const series = useMemo(() => dailyRevenueSeries(movements, range), [movements, range]);
  const prevUnits = useMemo(() => {
    const p = previousPeriod(range);
    const arr = new Array(days).fill(0);
    for (const m of movements) {
      if (m.type !== "sale") continue;
      const t = new Date(m.createdAt).getTime();
      if (t >= p.start.getTime() && t < p.end.getTime()) arr[Math.floor((t - p.start.getTime()) / DAY_MS)] += -m.quantity;
    }
    return arr;
  }, [movements, range, days]);
  const chartData = series.map((d, i) => ({ ...d, previousUnits: prevUnits[i] }));
  const categories = useMemo(() => categoryPerformance(products, movements, range, method), [products, movements, range, method]);
  const top = useMemo(
    () => productSales(products, movements, range).filter((r) => r.units > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 8),
    [products, movements, range]
  );
  const hasPrev = prev.units > 0;

  if (!loading && cur.units === 0 && prev.units === 0) {
    return (
      <Card>
        <EmptyState icon={LineChartIcon} title="No sales in this period" description="Record sales from a product's menu or detail panel and they'll show up here." />
      </Card>
    );
  }

  const margin = cur.revenue > 0 ? cur.grossProfit / cur.revenue : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric loading={loading} label="Total sales" value={money(cur.revenue, { decimals: false })} change={compare && hasPrev ? percentChange(cur.revenue, prev.revenue) : undefined} sub={compare && hasPrev ? `${money(prev.revenue, { decimals: false })} previous ${days} days` : `Last ${days} days`} />
        <Metric loading={loading} label="Units sold" value={formatNumber(cur.units)} change={compare && hasPrev ? percentChange(cur.units, prev.units) : undefined} sub={`${formatNumber(cur.transactions)} sale records`} />
        <Metric loading={loading} label="Average daily sales" value={money(cur.averageDailyRevenue, { decimals: false })} change={compare && hasPrev ? percentChange(cur.averageDailyRevenue, prev.averageDailyRevenue) : undefined} sub={`${formatNumber(cur.averageDailyUnits, 1)} units per day`} />
        <Metric loading={loading} label="Gross profit" value={money(cur.grossProfit, { decimals: false })} change={compare && hasPrev ? percentChange(cur.grossProfit, prev.grossProfit) : undefined} sub={`${formatPercent(margin)} margin at current cost prices`} />
      </div>

      <Card>
        <CardHeader
          title={metric === "revenue" ? "Revenue over time" : "Units sold over time"}
          description={compare ? `Daily, compared with the previous ${days} days (dashed).` : "Daily totals."}
          action={
            <Segmented size="sm" label="Chart metric" value={metric} onChange={setMetric} options={[{ value: "revenue", label: "Revenue" }, { value: "units", label: "Units" }]} />
          }
        />
        <CardBody className="h-72 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.16} />
                  <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(v) => (metric === "revenue" ? money(v, { compact: true }) : formatNumber(v))}
              />
              <Tooltip
                content={<ChartTooltip format={(v) => (metric === "revenue" ? money(v) : `${formatNumber(v)} units`)} />}
                cursor={{ stroke: "hsl(var(--border-strong))" }}
              />
              {compare && (
                <Line
                  type="monotone"
                  dataKey={metric === "revenue" ? "previousRevenue" : "previousUnits"}
                  name="Previous period"
                  stroke="hsl(var(--chart-3))"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              <Area
                type="monotone"
                dataKey={metric}
                name={metric === "revenue" ? "Revenue" : "Units"}
                stroke="hsl(var(--chart-1))"
                strokeWidth={2}
                fill="url(#revFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardBody>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Top products by revenue" description={`Last ${days} days`} />
          <CardBody>
            {top.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">No sales in this period.</p>
            ) : (
              <BarList
                format={(v) => money(v, { decimals: false })}
                rows={top.map((r) => ({ key: r.product.id, label: r.product.name, value: r.revenue, sub: `${formatNumber(r.units)} units` }))}
              />
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Category performance" description="Share of revenue by category." />
          <CardBody>
            <BarList
              format={(v) => money(v, { decimals: false })}
              rows={categories.filter((c) => c.revenue > 0).map((c) => ({ key: c.category, label: c.category, value: c.revenue, sub: formatPercent(c.share) }))}
            />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function InventoryTab({ days }: { days: number }) {
  const { products, movements, forecasts, method, loading } = useData();
  const money = useMoney();
  const range = useMemo(() => lastDays(days), [days]);
  const summary = useMemo(() => salesSummary(movements, products, range), [movements, products, range]);
  const atCost = inventoryValue(products, "cost");
  const atRetail = inventoryValue(products, "retail");
  const turnover = stockTurnover(summary.costOfGoods, days, atCost);
  const rows = useMemo(() => productSales(products, movements, lastDays(30)), [products, movements]);
  const dead = useMemo(() => deadStock(rows, 30), [rows]);
  const deadValue = dead.reduce((s, r) => s + r.product.quantity * r.product.costPrice, 0);
  const categories = useMemo(() => categoryPerformance(products, movements, range, method), [products, movements, range, method]);

  const ranked = useMemo(
    () =>
      products
        .map((p) => ({ p, f: forecasts.get(p.id)! }))
        .filter(({ f }) => f && f.basis === "history")
        .sort((a, b) => b.f.demandRate - a.f.demandRate),
    [products, forecasts]
  );
  const fast = ranked.slice(0, 5);
  const deadIds = new Set(dead.map((d) => d.product.id));
  const slow = [...ranked].reverse().filter(({ p }) => p.quantity > 0 && !deadIds.has(p.id)).slice(0, 5);

  if (!loading && products.length === 0) {
    return <Card><EmptyState icon={Archive} title="No inventory yet" description="Add products to see stock value and turnover." /></Card>;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric loading={loading} label="Inventory value" value={money(method === "cost" ? atCost : atRetail, { decimals: false })} sub={method === "cost" ? "At cost price" : "At selling price"} />
        <Metric loading={loading} label="Potential profit" value={money(atRetail - atCost, { decimals: false })} sub={`If all stock sells at ${money(atRetail, { compact: true })}`} />
        <Metric
          loading={loading}
          label="Stock turnover"
          value={turnover === null ? "—" : `${turnover.toFixed(1)}×`}
          sub={turnover ? `Per year · about ${Math.round(365 / turnover)} days of stock on hand` : "Needs sales and stock at cost"}
          hint="Cost of goods sold per year divided by current stock value at cost. Higher means stock sells through faster."
        />
        <Metric loading={loading} label="Dead stock" value={money(deadValue, { decimals: false })} sub={`${dead.length} product${dead.length === 1 ? "" : "s"} with no sales in 30 days`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Stock value by category" description={`${method === "cost" ? "At cost" : "At selling price"}, with revenue for the last ${days} days.`} />
          <CardBody className="h-72 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }} barGap={2}>
                <CartesianGrid horizontal={false} />
                <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v) => money(v, { compact: true })} />
                <YAxis type="category" dataKey="category" tickLine={false} axisLine={false} width={96} />
                <Tooltip content={<ChartTooltip format={(v) => money(v)} />} cursor={{ fill: "hsl(var(--muted))" }} />
                <Bar dataKey="stockValue" name="Stock value" fill="hsl(var(--chart-1))" radius={[0, 3, 3, 0]} maxBarSize={14} isAnimationActive={false} />
                <Bar dataKey="revenue" name="Revenue" fill="hsl(var(--chart-2))" radius={[0, 3, 3, 0]} maxBarSize={14} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Dead stock" description="In stock, but nothing sold in 30 days." />
          {dead.length === 0 ? (
            <EmptyState compact icon={Archive} title="No dead stock" description="Every product sold at least once in the last 30 days." />
          ) : (
            <ul className="divide-y border-t">
              {dead.map((r) => (
                <li key={r.product.id} className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
                  <ProductAvatar product={r.product} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.product.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {r.product.quantity} units · last sale {r.lastSaleAt ? formatRelativeTime(r.lastSaleAt) : "never"}
                    </span>
                  </span>
                  <span className="tabular font-medium">{money(r.product.quantity * r.product.costPrice, { decimals: false })}</span>
                </li>
              ))}
            </ul>
          )}
          {dead.length > 0 && <Explainer>Consider a discount or bundle to free up the cash tied in this stock, and stop reordering it.</Explainer>}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <MoverTable title="Fast-moving products" description="Highest daily sales rate." icon={TrendingUp} rows={fast} />
        <MoverTable title="Slow-moving products" description="Lowest daily sales rate (excluding dead stock)." icon={TrendingDown} rows={slow} />
      </div>
    </div>
  );
}

function MoverTable({
  title,
  description,
  icon: Icon,
  rows,
}: {
  title: string;
  description: string;
  icon: typeof TrendingUp;
  rows: { p: import("@/types").Product; f: import("@/lib/forecast").ProductForecast }[];
}) {
  const { viewProduct } = useInventory();
  return (
    <Card className="overflow-hidden">
      <CardHeader title={title} description={description} action={<Icon className="size-4 text-subtle-foreground" />} />
      {rows.length === 0 ? (
        <p className="px-5 pb-5 text-[13px] text-muted-foreground">Not enough sales history yet.</p>
      ) : (
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-y bg-muted/40 text-left text-xs text-muted-foreground">
              <th className="px-5 py-2 font-medium">Product</th>
              <th className="px-3 py-2 text-right font-medium">Per day</th>
              <th className="px-3 py-2 text-right font-medium">Stock</th>
              <th className="px-5 py-2 text-right font-medium">Cover</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(({ p, f }) => (
              <tr key={p.id} className="hover:bg-muted/40">
                <td className="max-w-0 px-5 py-2">
                  <button onClick={() => viewProduct(p.id)} className="block w-full truncate text-left font-medium hover:underline">{p.name}</button>
                </td>
                <td className="tabular px-3 py-2 text-right">{f.demandRate}</td>
                <td className="tabular px-3 py-2 text-right text-muted-foreground">{p.quantity}</td>
                <td className="tabular px-5 py-2 text-right">{formatDays(f.daysRemaining)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function ForecastTab() {
  const { products, forecasts, loading } = useData();
  const { openStockAction, viewProduct, now, settings } = useInventory();
  const money = useMoney();
  const [horizon, setHorizon] = useState<"7" | "14" | "30">("14");
  const [ordersOpen, setOrdersOpen] = useState(false);

  const all = useMemo(() => [...forecasts.values()], [forecasts]);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const windows = [7, 14, 30].map((d) => {
    const list = stockoutsWithin(all, d);
    return {
      days: d,
      count: list.length,
      estimates: list.filter((f) => f.isEstimate).length,
      atRisk: list.reduce((s, f) => s + f.demandRate * (byId.get(f.productId)?.sellingPrice ?? 0), 0),
    };
  });

  const plan = useMemo(() => purchasePlan(products, forecasts, Number(horizon)), [products, forecasts, horizon]);
  const totalCost = plan.reduce((s, r) => s + r.cost, 0);
  const totalUnits = plan.reduce((s, r) => s + r.orderQty, 0);

  // How many products stay in stock each day if nothing is reordered.
  const runway = useMemo(() => {
    const out: { label: string; inStock: number; demand: number }[] = [];
    const today = now.getTime();
    for (let d = 0; d <= 30; d++) {
      let inStock = 0;
      let demand = 0;
      for (const f of all) {
        if (f.daysRemaining === null || f.daysRemaining > d) inStock++;
        demand += f.demandRate;
      }
      out.push({ label: formatDate(new Date(today + d * DAY_MS)), inStock, demand: Math.round(demand) });
    }
    return out;
  }, [all, now]);

  const trending = useMemo(
    () =>
      products
        .map((p) => ({ p, f: forecasts.get(p.id)! }))
        .filter(({ f }) => f && f.trend !== null && Math.abs(f.trend) >= 0.15 && f.unitsSold >= 5)
        .sort((a, b) => Math.abs(b.f.trend!) - Math.abs(a.f.trend!))
        .slice(0, 6),
    [products, forecasts]
  );

  const estimates = all.filter((f) => f.isEstimate && f.basis !== "no_data").length;
  const noData = all.filter((f) => f.basis === "no_data").length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        {windows.map((w) => (
          <Metric
            key={w.days}
            loading={loading}
            label={`Expected stockouts · ${w.days} days`}
            value={w.count}
            sub={
              w.count === 0
                ? "No products expected to run out"
                : `${money(w.atRisk, { decimals: false })}/day in sales at risk${w.estimates ? ` · ${w.estimates} estimated` : ""}`
            }
          />
        ))}
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Recommended purchases"
          description={`What to order to cover forecast demand for the next ${horizon} days plus safety stock.`}
          action={
            <>
              <Segmented size="sm" label="Forecast horizon" value={horizon} onChange={setHorizon} options={[{ value: "7", label: "7 days" }, { value: "14", label: "14 days" }, { value: "30", label: "30 days" }]} />
              <Button size="sm" onClick={() => setOrdersOpen(true)} disabled={plan.length === 0}>
                <Truck /> Order list
              </Button>
            </>
          }
        />
        <OrderListDialog open={ordersOpen} onOpenChange={setOrdersOpen} />
        <div className="grid grid-cols-2 gap-px border-y bg-border sm:grid-cols-3">
          <div className="bg-card px-5 py-3">
            <p className="text-xs text-muted-foreground">Estimated spend</p>
            <p className="tabular text-lg font-semibold">{money(totalCost, { decimals: false })}</p>
          </div>
          <div className="bg-card px-5 py-3">
            <p className="text-xs text-muted-foreground">Units to order</p>
            <p className="tabular text-lg font-semibold">{formatNumber(totalUnits)}</p>
          </div>
          <div className="col-span-2 bg-card px-5 py-3 sm:col-span-1">
            <p className="text-xs text-muted-foreground">Products</p>
            <p className="tabular text-lg font-semibold">{plan.length}</p>
          </div>
        </div>
        {plan.length === 0 ? (
          <EmptyState compact icon={Archive} title="Nothing to buy" description={`Current stock covers the next ${horizon} days.`} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <th className="px-5 py-2 font-medium">Product</th>
                  <th className="px-3 py-2 font-medium">Supplier</th>
                  <th className="px-3 py-2 text-right font-medium">Forecast demand</th>
                  <th className="px-3 py-2 text-right font-medium">On hand</th>
                  <th className="px-3 py-2 text-right font-medium">Order</th>
                  <th className="px-3 py-2 text-right font-medium">Cost</th>
                  <th className="px-3 py-2 font-medium">Confidence</th>
                  <th className="px-5 py-2"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {plan.map((r) => (
                  <tr key={r.product.id} className="hover:bg-muted/40">
                    <td className="max-w-56 px-5 py-2">
                      <button onClick={() => viewProduct(r.product.id)} className="block truncate text-left font-medium hover:underline">{r.product.name}</button>
                    </td>
                    <td className="max-w-40 truncate px-3 py-2 text-muted-foreground">{r.product.supplier || "—"}</td>
                    <td className="tabular px-3 py-2 text-right">{r.demand}</td>
                    <td className="tabular px-3 py-2 text-right text-muted-foreground">{r.product.quantity}</td>
                    <td className="tabular px-3 py-2 text-right font-semibold">{r.orderQty}</td>
                    <td className="tabular px-3 py-2 text-right">{money(r.cost, { decimals: false })}</td>
                    <td className="px-3 py-2"><ConfidenceIndicator forecast={r.forecast} /></td>
                    <td className="px-5 py-2 text-right">
                      <Button size="xs" variant="outline" onClick={() => openStockAction(r.product.id, "restock", r.orderQty)}>Receive</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Stock runway" description="Products still in stock each day if you don't reorder anything." />
          <CardBody className="h-64 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={runway} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={28} />
                <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} domain={[0, products.length]} />
                <Tooltip content={<ChartTooltip format={(v, k) => (k === "inStock" ? `${v} of ${products.length}` : String(v))} />} />
                <Area type="stepAfter" dataKey="inStock" name="Products in stock" stroke="hsl(var(--chart-1))" strokeWidth={2} fill="hsl(var(--chart-1) / 0.1)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Demand trends" description="This week compared with the 28-day average." />
          {trending.length === 0 ? (
            <p className="px-5 pb-5 text-[13px] text-muted-foreground">No significant changes in demand.</p>
          ) : (
            <ul className="divide-y border-t">
              {trending.map(({ p, f }) => (
                <li key={p.id} className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
                  {f.trend! > 0 ? <TrendingUp className="size-4 text-success" /> : <TrendingDown className="size-4 text-critical" />}
                  <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                  <span className="tabular text-xs text-muted-foreground">{f.recentDailySales} vs {f.averageDailySales}/day</span>
                  <span className={cn("tabular w-12 text-right font-medium", f.trend! > 0 ? "text-success" : "text-critical")}>
                    {formatPercent(f.trend!, true)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="How forecasts work" />
        <CardBody className="grid gap-4 text-[13px] text-muted-foreground md:grid-cols-2">
          <div className="space-y-1.5">
            <p><span className="font-medium text-foreground">Average daily sales</span> = units sold over the last 28 days ÷ days observed. With 14+ days of history, the last 7 days count for 60% so recent changes show up quickly.</p>
            <p><span className="font-medium text-foreground">Days remaining</span> = current stock ÷ daily sales rate. <span className="font-medium text-foreground">Stockout date</span> = today + days remaining.</p>
          </div>
          <div className="space-y-1.5">
            <p><span className="font-medium text-foreground">Reorder point</span> = daily sales × supplier lead time + safety stock. <span className="font-medium text-foreground">Recommended order</span> = forecast demand over the lead time + your {settings?.orderCycleDays ?? ORDER_CYCLE_DAYS}-day order cycle + safety stock − current stock.</p>
            <p>
              Confidence depends on how many days of history exist and how steady sales are.
              {estimates > 0 && ` ${estimates} product${estimates === 1 ? " has" : "s have"} limited history and ${estimates === 1 ? "is" : "are"} marked as estimates.`}
              {noData > 0 && ` ${noData} product${noData === 1 ? " has" : "s have"} no sales and no expected sales, so no forecast is shown.`}
            </p>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
