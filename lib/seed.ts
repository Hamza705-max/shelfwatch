import type { Product } from "@/types";
import { PLACEHOLDER_IMAGES } from "./constants";
import { addActivity, markSeeded, saveProducts } from "./storage";

const now = new Date().toISOString();

const SEED_PRODUCTS: Omit<Product, "id" | "createdAt" | "updatedAt">[] = [
  {
    name: "Whole Milk",
    image: PLACEHOLDER_IMAGES.Dairy,
    quantity: 24,
    price: 3.49,
    category: "Dairy",
    lowStockThreshold: 12,
    averageDailySales: 4.2,
  },
  {
    name: "Sourdough Bread",
    image: PLACEHOLDER_IMAGES.Bakery,
    quantity: 8,
    price: 4.99,
    category: "Bakery",
    lowStockThreshold: 10,
    averageDailySales: 3.5,
  },
  {
    name: "Bananas",
    image: PLACEHOLDER_IMAGES.Produce,
    quantity: 45,
    price: 0.59,
    category: "Produce",
    lowStockThreshold: 20,
    averageDailySales: 8.0,
  },
  {
    name: "Orange Juice",
    image: PLACEHOLDER_IMAGES.Beverages,
    quantity: 6,
    price: 5.29,
    category: "Beverages",
    lowStockThreshold: 8,
    averageDailySales: 2.1,
  },
  {
    name: "Potato Chips",
    image: PLACEHOLDER_IMAGES.Snacks,
    quantity: 32,
    price: 2.99,
    category: "Snacks",
    lowStockThreshold: 15,
    averageDailySales: 5.5,
  },
  {
    name: "Paper Towels",
    image: PLACEHOLDER_IMAGES.Household,
    quantity: 4,
    price: 6.99,
    category: "Household",
    lowStockThreshold: 6,
    averageDailySales: 1.2,
  },
  {
    name: "Free Range Eggs",
    image: PLACEHOLDER_IMAGES.Dairy,
    quantity: 18,
    price: 4.49,
    category: "Dairy",
    lowStockThreshold: 10,
    averageDailySales: 3.8,
  },
  {
    name: "Sparkling Water",
    image: PLACEHOLDER_IMAGES.Beverages,
    quantity: 2,
    price: 1.29,
    category: "Beverages",
    lowStockThreshold: 12,
    averageDailySales: 6.0,
  },
];

export function seedDemoData(): void {
  const products: Product[] = SEED_PRODUCTS.map((p) => ({
    ...p,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  }));

  saveProducts(products);
  markSeeded();

  addActivity({
    type: "add",
    productId: products[0].id,
    productName: products[0].name,
    message: "Demo inventory loaded",
  });
}
