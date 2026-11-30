/**
 * Alert centre rules. Alerts are derived from products + forecasts on every
 * render, so they can never drift out of sync with stock. Only the owner's
 * "resolved" / "dismissed" decisions are stored.
 */

import type { AlertState, Product, StockMovement, StoreSettings } from "@/types";
import type { ProductForecast } from "./forecast";

export type AlertType =
  | "out_of_stock"
  | "critical_stock"
  | "predicted_stockout"
  | "low_stock"
  | "overstock"
  | "unusual_sales";

export type AlertSeverity = "critical" | "high" | "medium" | "low";

export interface InventoryAlert {
  key: string;
  type: AlertType;
  severity: AlertSeverity;
  product: Product;
  forecast: ProductForecast;
  title: string;
  detail: string;
  recommendedAction: string;
  /** Suggested restock quantity, when restocking is the right action. */
  orderQty: number;
  /** Last stock change for the product: when this condition started. */
  detectedAt: string;
  /** Lost revenue per day if it runs out: used to break ties. */
  dailyRevenueAtRisk: number;
}

export const ALERT_TYPE_LABEL: Record<AlertType, string> = {
  out_of_stock: "Out of stock",
  critical_stock: "Critical stock",
  predicted_stockout: "Predicted stockout",
  low_stock: "Low stock",
  overstock: "Overstock",
  unusual_sales: "Unusual sales",
};

export const SEVERITY_RANK: Record<AlertSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const DISMISS_MS = 24 * 60 * 60 * 1000;

export function alertKey(productId: string, type: AlertType): string {
  return `${productId}:${type}`;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export function buildAlerts(
  products: Product[],
  forecasts: Map<string, ProductForecast>,
  movements: StockMovement[],
  settings: Pick<StoreSettings, "overstockDays">
): InventoryAlert[] {
  const lastChange = new Map<string, string>();
  for (const m of movements) {
    const prev = lastChange.get(m.productId);
    if (!prev || prev < m.createdAt) lastChange.set(m.productId, m.createdAt);
  }

  const alerts: InventoryAlert[] = [];

  for (const product of products) {
    const f = forecasts.get(product.id);
    if (!f) continue;
    const detectedAt = lastChange.get(product.id) ?? product.updatedAt;
    const atRisk = f.demandRate * product.sellingPrice;
    const push = (
      type: AlertType,
      severity: AlertSeverity,
      title: string,
      detail: string,
      recommendedAction: string,
      orderQty = 0
    ) =>
      alerts.push({
        key: alertKey(product.id, type),
        type,
        severity,
        product,
        forecast: f,
        title,
        detail,
        recommendedAction,
        orderQty,
        detectedAt,
        dailyRevenueAtRisk: atRisk,
      });

    const orderQty = Math.max(f.recommendedOrderQty, 1);
    const days = f.daysRemaining;

    if (product.quantity <= 0) {
      push(
        "out_of_stock",
        "critical",
        `${product.name} is out of stock`,
        f.demandRate > 0
          ? `You're missing about ${f.demandRate} sales a day.`
          : "No units left on the shelf.",
        `Order ${plural(orderQty, "unit")}${product.supplier ? ` from ${product.supplier}` : ""} today.`,
        orderQty
      );
    } else if (f.urgency === "critical") {
      push(
        "critical_stock",
        "critical",
        `${product.name} runs out in about ${days} day${days === 1 ? "" : "s"}`,
        `${plural(product.quantity, "unit")} left, selling ${f.demandRate}/day.`,
        `Restock ${plural(orderQty, "unit")} now${product.leadTimeDays > 0 ? `: delivery takes ${plural(product.leadTimeDays, "day")}` : ""}.`,
        orderQty
      );
    } else if (
      days !== null &&
      product.quantity <= f.reorderPoint &&
      f.demandRate > 0
    ) {
      push(
        "predicted_stockout",
        f.urgency === "high" ? "high" : "medium",
        days <= product.leadTimeDays
          ? `${product.name} will run out before a new order arrives`
          : `${product.name} has reached its reorder point`,
        `About ${days} days of stock left; supplier lead time is ${plural(product.leadTimeDays, "day")} and you keep ${plural(f.safetyStock, "unit")} as safety stock.`,
        days <= product.leadTimeDays
          ? `Order ${plural(orderQty, "unit")} now. Expect a short gap on the shelf.`
          : `Place an order for ${plural(orderQty, "unit")} now to avoid running out.`,
        orderQty
      );
    } else if (product.quantity <= product.minStock) {
      push(
        "low_stock",
        f.urgency === "high" ? "high" : "medium",
        `${product.name} is below its minimum level`,
        `${plural(product.quantity, "unit")} left, minimum is ${product.minStock}.`,
        orderQty > 1
          ? `Top up with ${plural(orderQty, "unit")}.`
          : "Top up to your minimum level.",
        orderQty
      );
    }

    if (
      f.basis === "history" &&
      days !== null &&
      days > settings.overstockDays &&
      product.quantity > product.minStock * 2
    ) {
      const excess = Math.max(
        0,
        Math.floor(product.quantity - f.demandRate * settings.overstockDays)
      );
      push(
        "overstock",
        "low",
        `${product.name} is overstocked`,
        `${Math.round(days)} days of stock on hand at the current rate.`,
        `Hold off reordering. Consider a promotion to move about ${plural(excess, "unit")}.`
      );
    }

    if (f.trend !== null && Math.abs(f.trend) >= 0.5 && f.unitsSold >= 10) {
      const up = f.trend > 0;
      push(
        "unusual_sales",
        up ? "medium" : "low",
        `${product.name} sales are ${up ? "up" : "down"} ${Math.round(Math.abs(f.trend) * 100)}%`,
        `${f.recentDailySales}/day this week vs ${f.averageDailySales}/day on average.`,
        up
          ? "Check you have enough stock for the extra demand."
          : "Check pricing, placement or expiry, and order less next time."
      );
    }
  }

  return alerts.sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      (a.forecast.daysRemaining ?? Infinity) -
        (b.forecast.daysRemaining ?? Infinity) ||
      b.dailyRevenueAtRisk - a.dailyRevenueAtRisk
  );
}

/** Hide alerts the owner resolved (until stock changes) or dismissed (for 24h). */
export function isAlertSuppressed(
  alert: InventoryAlert,
  states: AlertState[],
  now: Date = new Date()
): boolean {
  const state = states.find((s) => s.key === alert.key);
  if (!state) return false;
  if (state.status === "resolved") {
    return state.quantityAtAction === alert.product.quantity;
  }
  return now.getTime() - new Date(state.createdAt).getTime() < DISMISS_MS;
}
