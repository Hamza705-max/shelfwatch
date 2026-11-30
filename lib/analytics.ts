/**
 * Analytics derived from stock movements. Pure functions, shared by pages.
 */

import type { Category, Product, StockMovement, ValuationMethod } from "@/types";
import {
  DAY_MS,
  type ProductForecast,
  projectedDemand,
  startOfDay,
} from "./forecast";

export interface PeriodRange {
  start: Date;
  end: Date;
  days: number;
}

/** The last `days` full days, ending at the end of today. */
export function lastDays(days: number, now: Date = new Date()): PeriodRange {
  const end = new Date(startOfDay(now).getTime() + DAY_MS);
  return { start: new Date(end.getTime() - days * DAY_MS), end, days };
}

/** The period of the same length immediately before `range`. */
export function previousPeriod(range: PeriodRange): PeriodRange {
  return {
    start: new Date(range.start.getTime() - range.days * DAY_MS),
    end: range.start,
    days: range.days,
  };
}

function inRange(m: StockMovement, r: PeriodRange): boolean {
  const t = new Date(m.createdAt).getTime();
  return t >= r.start.getTime() && t < r.end.getTime();
}

export interface SalesSummary {
  revenue: number;
  units: number;
  costOfGoods: number;
  grossProfit: number;
  transactions: number;
  averageDailyUnits: number;
  averageDailyRevenue: number;
}

export function salesSummary(
  movements: StockMovement[],
  products: Product[],
  range: PeriodRange
): SalesSummary {
  const cost = new Map(products.map((p) => [p.id, p.costPrice]));
  let revenue = 0;
  let units = 0;
  let costOfGoods = 0;
  let transactions = 0;
  for (const m of movements) {
    if (m.type !== "sale" || !inRange(m, range)) continue;
    const u = -m.quantity;
    units += u;
    revenue += u * m.unitPrice;
    costOfGoods += u * (cost.get(m.productId) ?? 0);
    transactions += 1;
  }
  return {
    revenue,
    units,
    costOfGoods,
    grossProfit: revenue - costOfGoods,
    transactions,
    averageDailyUnits: units / range.days,
    averageDailyRevenue: revenue / range.days,
  };
}

/** Percent change, or null when there is no baseline to compare against. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / previous;
}

export interface DailyPoint {
  date: string; // ISO date (yyyy-mm-dd)
  label: string;
  revenue: number;
  units: number;
  previousRevenue: number;
}

export function dailyRevenueSeries(
  movements: StockMovement[],
  range: PeriodRange
): DailyPoint[] {
  const prev = previousPeriod(range);
  const points: DailyPoint[] = [];
  for (let i = 0; i < range.days; i++) {
    const day = new Date(range.start.getTime() + i * DAY_MS);
    points.push({
      date: day.toISOString().slice(0, 10),
      label: day.toLocaleDateString("en-ZA", { day: "numeric", month: "short" }),
      revenue: 0,
      units: 0,
      previousRevenue: 0,
    });
  }
  for (const m of movements) {
    if (m.type !== "sale") continue;
    const t = new Date(m.createdAt).getTime();
    const value = -m.quantity * m.unitPrice;
    if (t >= range.start.getTime() && t < range.end.getTime()) {
      const i = Math.floor((t - range.start.getTime()) / DAY_MS);
      points[i].revenue += value;
      points[i].units += -m.quantity;
    } else if (t >= prev.start.getTime() && t < prev.end.getTime()) {
      const i = Math.floor((t - prev.start.getTime()) / DAY_MS);
      points[i].previousRevenue += value;
    }
  }
  return points;
}

export function unitValue(p: Product, method: ValuationMethod): number {
  return method === "retail" ? p.sellingPrice : p.costPrice;
}

export function inventoryValue(products: Product[], method: ValuationMethod): number {
  return products.reduce((s, p) => s + Math.max(0, p.quantity) * unitValue(p, method), 0);
}

export interface CategoryRow {
  category: Category;
  revenue: number;
  units: number;
  stockValue: number;
  products: number;
  share: number;
}

export function categoryPerformance(
  products: Product[],
  movements: StockMovement[],
  range: PeriodRange,
  method: ValuationMethod
): CategoryRow[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows = new Map<Category, CategoryRow>();
  const row = (c: Category) => {
    let r = rows.get(c);
    if (!r) {
      r = { category: c, revenue: 0, units: 0, stockValue: 0, products: 0, share: 0 };
      rows.set(c, r);
    }
    return r;
  };
  for (const p of products) {
    const r = row(p.category);
    r.products += 1;
    r.stockValue += Math.max(0, p.quantity) * unitValue(p, method);
  }
  for (const m of movements) {
    if (m.type !== "sale" || !inRange(m, range)) continue;
    const p = byId.get(m.productId);
    if (!p) continue;
    const r = row(p.category);
    r.revenue += -m.quantity * m.unitPrice;
    r.units += -m.quantity;
  }
  const total = [...rows.values()].reduce((s, r) => s + r.revenue, 0);
  return [...rows.values()]
    .map((r) => ({ ...r, share: total > 0 ? r.revenue / total : 0 }))
    .sort((a, b) => b.revenue - a.revenue);
}

export interface ProductSalesRow {
  product: Product;
  units: number;
  revenue: number;
  lastSaleAt: string | null;
}

export function productSales(
  products: Product[],
  movements: StockMovement[],
  range: PeriodRange
): ProductSalesRow[] {
  const rows = new Map<string, ProductSalesRow>(
    products.map((p) => [p.id, { product: p, units: 0, revenue: 0, lastSaleAt: null }])
  );
  for (const m of movements) {
    if (m.type !== "sale") continue;
    const r = rows.get(m.productId);
    if (!r) continue;
    if (!r.lastSaleAt || r.lastSaleAt < m.createdAt) r.lastSaleAt = m.createdAt;
    if (!inRange(m, range)) continue;
    r.units += -m.quantity;
    r.revenue += -m.quantity * m.unitPrice;
  }
  return [...rows.values()];
}

/**
 * Stock with no sales in `days` days, ignoring products added recently
 * (they haven't had a fair chance to sell yet).
 */
export function deadStock(
  rows: ProductSalesRow[],
  days = 30,
  now: Date = new Date()
): ProductSalesRow[] {
  const cutoff = now.getTime() - days * DAY_MS;
  return rows.filter(
    (r) =>
      r.product.quantity > 0 &&
      new Date(r.product.createdAt).getTime() < cutoff &&
      (!r.lastSaleAt || new Date(r.lastSaleAt).getTime() < cutoff)
  );
}

/**
 * Annualised stock turnover: cost of goods sold per year / stock value at cost.
 * Uses current stock value as the average-inventory approximation.
 */
export function stockTurnover(
  costOfGoods: number,
  periodDays: number,
  stockValueAtCost: number
): number | null {
  if (stockValueAtCost <= 0) return null;
  return (costOfGoods / periodDays) * 365 / stockValueAtCost;
}

export interface PurchasePlanRow {
  product: Product;
  forecast: ProductForecast;
  demand: number;
  orderQty: number;
  cost: number;
}

/**
 * What to buy to cover the next `horizonDays` days plus safety stock.
 */
export function purchasePlan(
  products: Product[],
  forecasts: Map<string, ProductForecast>,
  horizonDays: number
): PurchasePlanRow[] {
  const rows: PurchasePlanRow[] = [];
  for (const p of products) {
    const f = forecasts.get(p.id);
    if (!f || f.demandRate <= 0) continue;
    const demand = projectedDemand(f, horizonDays);
    const orderQty = Math.max(0, Math.ceil(demand + f.safetyStock - Math.max(0, p.quantity)));
    if (orderQty <= 0) continue;
    rows.push({ product: p, forecast: f, demand, orderQty, cost: orderQty * p.costPrice });
  }
  return rows.sort((a, b) => b.cost - a.cost);
}
