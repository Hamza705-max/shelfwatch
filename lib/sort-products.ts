import { predictRestock, isLowStock } from "@/lib/predictions";
import type { Product, SortOption, StockFilter } from "@/types";

export function filterByStock(
  products: Product[],
  filter: StockFilter
): Product[] {
  switch (filter) {
    case "low":
      return products.filter(isLowStock);
    case "out":
      return products.filter((p) => p.quantity === 0);
    case "healthy":
      return products.filter((p) => !isLowStock(p) && p.quantity > 0);
    default:
      return products;
  }
}

export function sortProducts(
  products: Product[],
  sort: SortOption
): Product[] {
  const sorted = [...products];
  switch (sort) {
    case "name-asc":
      return sorted.sort((a, b) => a.name.localeCompare(b.name));
    case "name-desc":
      return sorted.sort((a, b) => b.name.localeCompare(a.name));
    case "quantity-asc":
      return sorted.sort((a, b) => a.quantity - b.quantity);
    case "quantity-desc":
      return sorted.sort((a, b) => b.quantity - a.quantity);
    case "price-asc":
      return sorted.sort((a, b) => a.price - b.price);
    case "price-desc":
      return sorted.sort((a, b) => b.price - a.price);
    case "urgency":
      return sorted.sort(
        (a, b) =>
          predictRestock(a).daysRemaining - predictRestock(b).daysRemaining
      );
    default:
      return sorted;
  }
}
