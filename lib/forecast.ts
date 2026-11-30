/**
 * Restocking forecast engine.
 *
 * Pure functions only: no React, no storage. The UI, the local repository
 * and the Cloudflare Worker all use this module, so every number a shop owner
 * sees is calculated in exactly one place.
 *
 * Formulas (per product):
 *   Average daily sales     = units sold in window / days observed
 *   Days of stock remaining = current stock / demand rate
 *   Estimated stockout date = today + days of stock remaining
 *   Safety stock            = demand rate x safety stock days
 *   Reorder point           = demand rate x supplier lead time + safety stock
 *   Reorder quantity        = forecast demand over (lead time + order cycle)
 *                             + safety stock - current stock
 *
 * "Demand rate" blends the long-run average with the last 7 days once there
 * are at least 14 days of history, so recent changes in demand show up early.
 */

import type { Product, StockMovement } from "@/types";

export const DAY_MS = 86_400_000;
/** Default days of demand an order covers beyond the supplier lead time. */
export const ORDER_CYCLE_DAYS = 7;
const RECENT_DAYS = 7;
const MIN_DAYS_FOR_TREND = 14;

export type Urgency = "critical" | "high" | "medium" | "healthy";
export type Confidence = "high" | "medium" | "low";
export type ForecastBasis = "history" | "owner_estimate" | "no_data";
export type StockStatus = "out" | "low" | "in_stock";

export interface ForecastOptions {
  now?: Date;
  windowDays?: number;
  safetyStockDays?: number;
  orderCycleDays?: number;
}

export interface ProductForecast {
  productId: string;
  basis: ForecastBasis;
  /** Days of sales history the averages are based on. */
  observedDays: number;
  unitsSold: number;
  revenue: number;
  averageDailySales: number;
  recentDailySales: number;
  /** Units per day used for projections. */
  demandRate: number;
  /** Recent vs. long-run demand, e.g. 0.25 = selling 25% faster lately. */
  trend: number | null;
  daysRemaining: number | null;
  stockoutDate: Date | null;
  safetyStock: number;
  reorderPoint: number;
  recommendedOrderQty: number;
  confidence: Confidence;
  /** True when the numbers should be read as a rough estimate. */
  isEstimate: boolean;
  urgency: Urgency;
  stockStatus: StockStatus;
  explanation: string;
}

export const URGENCY_RANK: Record<Urgency, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  healthy: 3,
};

export const URGENCY_LABEL: Record<Urgency, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  healthy: "Healthy",
};

export const URGENCY_HINT: Record<Urgency, string> = {
  critical: "Runs out within 2 days",
  high: "Runs out in 3–5 days",
  medium: "Runs out in 6–10 days",
  healthy: "More than 10 days of stock",
};

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY_MS);
}

export function stockStatusOf(p: Pick<Product, "quantity" | "minStock">): StockStatus {
  if (p.quantity <= 0) return "out";
  if (p.quantity <= p.minStock) return "low";
  return "in_stock";
}

export function urgencyFromDays(days: number | null, quantity: number): Urgency {
  if (quantity <= 0) return "critical";
  if (days === null) return "healthy";
  if (days <= 2) return "critical";
  if (days <= 5) return "high";
  if (days <= 10) return "medium";
  return "healthy";
}

/** Units sold per calendar day, oldest first, for the last `days` days. */
export function dailySalesSeries(
  sales: StockMovement[],
  days: number,
  now: Date = new Date()
): number[] {
  const end = startOfDay(now).getTime() + DAY_MS;
  const start = end - days * DAY_MS;
  const series = new Array<number>(days).fill(0);
  for (const m of sales) {
    if (m.type !== "sale") continue;
    const t = new Date(m.createdAt).getTime();
    if (t < start || t >= end) continue;
    series[Math.floor((t - start) / DAY_MS)] += -m.quantity;
  }
  return series;
}

function coefficientOfVariation(values: number[]): number {
  if (values.length === 0) return Infinity;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return Infinity;
  const variance =
    values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Forecast one product. `movements` may contain every movement in the store;
 * only this product's sales are used.
 */
export function forecastProduct(
  product: Product,
  movements: StockMovement[],
  opts: ForecastOptions = {}
): ProductForecast {
  const now = opts.now ?? new Date();
  const windowDays = Math.max(7, opts.windowDays ?? 28);
  const safetyDays = Math.max(0, opts.safetyStockDays ?? 3);
  const cycleDays = Math.max(1, opts.orderCycleDays ?? ORDER_CYCLE_DAYS);

  const sales = movements.filter(
    (m) => m.productId === product.id && m.type === "sale"
  );

  // Days we could have observed sales: capped by the window and by product age.
  const ageDays = Math.max(
    1,
    Math.ceil((startOfDay(now).getTime() + DAY_MS - startOfDay(new Date(product.createdAt)).getTime()) / DAY_MS)
  );
  const observedDays = Math.min(windowDays, ageDays);

  const series = dailySalesSeries(sales, observedDays, now);
  const unitsSold = series.reduce((a, b) => a + b, 0);
  const windowStart = startOfDay(now).getTime() + DAY_MS - observedDays * DAY_MS;
  const revenue = sales
    .filter((m) => new Date(m.createdAt).getTime() >= windowStart)
    .reduce((sum, m) => sum + -m.quantity * m.unitPrice, 0);

  const averageDailySales = unitsSold / observedDays;
  const recentSlice = series.slice(-Math.min(RECENT_DAYS, observedDays));
  const recentDailySales =
    recentSlice.reduce((a, b) => a + b, 0) / Math.max(1, recentSlice.length);

  let basis: ForecastBasis;
  let demandRate: number;
  let trend: number | null = null;

  if (unitsSold > 0) {
    basis = "history";
    if (observedDays >= MIN_DAYS_FOR_TREND && averageDailySales > 0) {
      trend = recentDailySales / averageDailySales - 1;
      demandRate = 0.6 * recentDailySales + 0.4 * averageDailySales;
    } else {
      demandRate = averageDailySales;
    }
  } else if (product.expectedDailySales > 0) {
    basis = "owner_estimate";
    demandRate = product.expectedDailySales;
  } else {
    basis = "no_data";
    demandRate = 0;
  }

  // Confidence: more days and steadier sales = more trustworthy.
  const salesDays = series.filter((v) => v > 0).length;
  const cv = coefficientOfVariation(series);
  let confidence: Confidence = "low";
  if (basis === "history") {
    if (observedDays >= 21 && salesDays >= 10 && cv < 0.75) confidence = "high";
    else if (observedDays >= 10 && salesDays >= 5 && cv < 1.25) confidence = "medium";
  }
  const isEstimate = basis !== "history" || confidence === "low";

  const qty = Math.max(0, product.quantity);
  const daysRemaining =
    qty <= 0 ? 0 : demandRate > 0 ? qty / demandRate : null;
  const stockoutDate =
    daysRemaining === null ? null : addDays(now, daysRemaining);

  const lead = Math.max(0, product.leadTimeDays);
  const safetyStock = Math.ceil(demandRate * safetyDays);
  const reorderPoint = Math.ceil(demandRate * lead + safetyStock);
  const demandOverCover = demandRate * (lead + cycleDays);
  const recommendedOrderQty =
    demandRate > 0
      ? Math.max(0, Math.ceil(demandOverCover + safetyStock - qty))
      : qty <= product.minStock
        ? Math.max(0, product.minStock * 2 - qty)
        : 0;

  const status = stockStatusOf(product);
  let urgency = urgencyFromDays(daysRemaining, qty);
  // Without any demand signal, fall back to the owner's minimum stock level.
  if (basis === "no_data" && status === "low") urgency = "medium";

  let explanation: string;
  if (basis === "history") {
    explanation = `Based on ${round1(unitsSold)} units sold over the last ${observedDays} day${observedDays === 1 ? "" : "s"}`;
    if (trend !== null && Math.abs(trend) >= 0.2) {
      explanation += `; demand is ${trend > 0 ? "up" : "down"} ${Math.round(Math.abs(trend) * 100)}% this week`;
    }
    if (confidence === "low") {
      explanation += ". Limited history, so treat this as an estimate";
    }
    explanation += ".";
  } else if (basis === "owner_estimate") {
    explanation =
      "No sales recorded yet. Using your expected daily sales as a rough estimate until real sales come in.";
  } else {
    explanation =
      "No sales recorded and no expected sales set, so a stockout date can't be predicted yet.";
  }

  return {
    productId: product.id,
    basis,
    observedDays,
    unitsSold,
    revenue,
    averageDailySales: round1(averageDailySales),
    recentDailySales: round1(recentDailySales),
    demandRate: round1(demandRate),
    trend,
    daysRemaining: daysRemaining === null ? null : round1(daysRemaining),
    stockoutDate,
    safetyStock,
    reorderPoint,
    recommendedOrderQty,
    confidence,
    isEstimate,
    urgency,
    stockStatus: status,
    explanation,
  };
}

export function forecastAll(
  products: Product[],
  movements: StockMovement[],
  opts: ForecastOptions = {}
): Map<string, ProductForecast> {
  const byProduct = new Map<string, StockMovement[]>();
  for (const m of movements) {
    if (m.type !== "sale") continue;
    const list = byProduct.get(m.productId);
    if (list) list.push(m);
    else byProduct.set(m.productId, [m]);
  }
  const out = new Map<string, ProductForecast>();
  for (const p of products) {
    out.set(p.id, forecastProduct(p, byProduct.get(p.id) ?? [], opts));
  }
  return out;
}

/** Units a product is expected to need over the next `days` days. */
export function projectedDemand(f: ProductForecast, days: number): number {
  return Math.ceil(f.demandRate * days);
}

/** Products expected to run out within `days` days (out of stock counts). */
export function stockoutsWithin(
  forecasts: Iterable<ProductForecast>,
  days: number
): ProductForecast[] {
  return [...forecasts].filter(
    (f) => f.daysRemaining !== null && f.daysRemaining <= days
  );
}
