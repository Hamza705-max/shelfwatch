export const CATEGORIES = [
  "Dairy",
  "Bakery",
  "Produce",
  "Beverages",
  "Snacks",
  "Household",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Product {
  id: string;
  name: string;
  image: string;
  quantity: number;
  price: number;
  category: Category;
  lowStockThreshold: number;
  averageDailySales: number;
  createdAt: string;
  updatedAt: string;
}

export type ActivityType = "add" | "edit" | "delete" | "stock_adjust";

export interface Activity {
  id: string;
  type: ActivityType;
  productId: string;
  productName: string;
  message: string;
  timestamp: string;
}

export interface ProductInput {
  name: string;
  image: string;
  quantity: number;
  price: number;
  category: Category;
  lowStockThreshold: number;
  averageDailySales: number;
}

export interface InventoryStats {
  totalProducts: number;
  lowStockCount: number;
  inventoryValue: number;
  outOfStockCount: number;
  healthyCount: number;
  totalUnits: number;
}

export type SortOption =
  | "name-asc"
  | "name-desc"
  | "quantity-asc"
  | "quantity-desc"
  | "price-asc"
  | "price-desc"
  | "urgency";

export type StockFilter = "all" | "low" | "out" | "healthy";

export type ViewMode = "grid" | "list";

export interface AppSettings {
  defaultLowStockThreshold: number;
  onboardingComplete: boolean;
}
