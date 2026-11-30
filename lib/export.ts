import type { Product, Store } from "@/types";
import type { ProductForecast } from "./forecast";

function cell(v: unknown): string {
  const s = String(v ?? "");
  // Guard against spreadsheet formula injection.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportProductsCsv(
  products: Product[],
  forecasts: Map<string, ProductForecast>,
  store: Store
): void {
  const headers = [
    "Name",
    "SKU",
    "Category",
    "Supplier",
    `Cost price (${store.currency})`,
    `Selling price (${store.currency})`,
    "Quantity",
    "Minimum stock",
    "Lead time (days)",
    "Avg daily sales",
    "Days remaining",
    "Reorder point",
    "Recommended order",
    "Forecast confidence",
  ];
  const rows = products.map((p) => {
    const f = forecasts.get(p.id);
    return [
      p.name,
      p.sku,
      p.category,
      p.supplier,
      p.costPrice.toFixed(2),
      p.sellingPrice.toFixed(2),
      p.quantity,
      p.minStock,
      p.leadTimeDays,
      f?.averageDailySales ?? "",
      f?.daysRemaining ?? "",
      f?.reorderPoint ?? "",
      f?.recommendedOrderQty ?? "",
      f ? (f.isEstimate ? `${f.confidence} (estimate)` : f.confidence) : "",
    ];
  });
  const csv = [headers, ...rows].map((r) => r.map(cell).join(",")).join("\n");
  const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `shelfwatch-${store.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
