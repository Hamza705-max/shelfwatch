import type { Product } from "@/types";

export interface RestockPrediction {
  productId: string;
  productName: string;
  daysRemaining: number;
  message: string;
  urgency: "critical" | "warning" | "ok";
}

export function predictRestock(product: Product): RestockPrediction {
  const sales = Math.max(product.averageDailySales, 0.1);
  const daysRemaining = Math.ceil(product.quantity / sales);

  let urgency: RestockPrediction["urgency"] = "ok";
  if (daysRemaining <= 3) urgency = "critical";
  else if (daysRemaining <= 7) urgency = "warning";

  const dayLabel = daysRemaining === 1 ? "day" : "days";
  const message =
    product.quantity === 0
      ? `${product.name} is out of stock — restock immediately`
      : `${product.name} may run out in ${daysRemaining} ${dayLabel}`;

  return {
    productId: product.id,
    productName: product.name,
    daysRemaining,
    message,
    urgency,
  };
}

export function isLowStock(product: Product): boolean {
  return product.quantity <= product.lowStockThreshold;
}

export function getFastSellingProducts(
  products: Product[],
  limit = 5
): Product[] {
  return [...products]
    .sort((a, b) => b.averageDailySales - a.averageDailySales)
    .slice(0, limit);
}
