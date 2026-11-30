/**
 * Demo data: a convenience store with 60 days of simulated sales history.
 * Deterministic (seeded random) so the demo looks the same every time it is
 * reset. Shared by the browser repository and the Worker's /demo endpoint.
 */

import type { Activity, Category, Product, StockMovement } from "@/types";
import { DAY_MS, startOfDay } from "./forecast";
import { makeActivity, uid } from "./domain";

interface SeedItem {
  name: string;
  sku: string;
  category: Category;
  cost: number;
  price: number;
  /** Final quantity on hand. */
  qty: number;
  min: number;
  supplier: string;
  lead: number;
  /** Base units sold per day. */
  rate: number;
  /** Multiplier applied over the last 7 days to simulate demand change. */
  recent?: number;
  /** Days since the product was added (default 75). */
  age?: number;
  /** Days since the last sale (to simulate dead stock). */
  silentFor?: number;
  expected?: number;
  description?: string;
}

const SUPPLIERS = {
  wholesale: "Metro Cash & Carry",
  bakery: "Sunrise Bakery",
  dairy: "Valley Dairy Co-op",
  drinks: "Coastal Beverages",
  home: "CleanHome Distributors",
};

const ITEMS: SeedItem[] = [
  { name: "White bread 700g", sku: "BRD-700W", category: "Bakery", cost: 14, price: 19, qty: 9, min: 15, supplier: SUPPLIERS.bakery, lead: 1, rate: 11, description: "Daily delivery, sliced white loaf." },
  { name: "Full cream milk 1L", sku: "MLK-1L-FC", category: "Dairy", cost: 15.5, price: 21, qty: 14, min: 12, supplier: SUPPLIERS.dairy, lead: 2, rate: 4.2 },
  { name: "Cola 2L", sku: "BEV-COLA-2L", category: "Beverages", cost: 19, price: 28, qty: 34, min: 12, supplier: SUPPLIERS.drinks, lead: 3, rate: 3.4, recent: 1.35 },
  { name: "Maize meal 5kg", sku: "GRC-MAIZE-5", category: "Groceries", cost: 58, price: 75, qty: 22, min: 6, supplier: SUPPLIERS.wholesale, lead: 4, rate: 1.6 },
  { name: "White sugar 2.5kg", sku: "GRC-SUGAR-25", category: "Groceries", cost: 41, price: 54, qty: 0, min: 6, supplier: SUPPLIERS.wholesale, lead: 4, rate: 1.4 },
  { name: "Sunflower oil 2L", sku: "GRC-OIL-2L", category: "Groceries", cost: 62, price: 82, qty: 11, min: 5, supplier: SUPPLIERS.wholesale, lead: 4, rate: 0.9 },
  { name: "Large eggs 18-pack", sku: "DRY-EGG-18", category: "Dairy", cost: 52, price: 69, qty: 7, min: 6, supplier: SUPPLIERS.dairy, lead: 2, rate: 1.9 },
  { name: "Salted chips 125g", sku: "SNK-CHIP-125", category: "Snacks", cost: 13, price: 20, qty: 48, min: 20, supplier: SUPPLIERS.wholesale, lead: 4, rate: 5.6 },
  { name: "Energy drink 500ml", sku: "BEV-ENRG-500", category: "Beverages", cost: 14, price: 22, qty: 18, min: 12, supplier: SUPPLIERS.drinks, lead: 3, rate: 3.5, age: 6, description: "New line, added this week." },
  { name: "Sparkling water 500ml", sku: "BEV-WTR-500", category: "Beverages", cost: 6, price: 11, qty: 40, min: 24, supplier: SUPPLIERS.drinks, lead: 3, rate: 6.2, recent: 0.4 },
  { name: "Instant noodles 70g", sku: "GRC-NOOD-70", category: "Groceries", cost: 4.5, price: 7.5, qty: 96, min: 30, supplier: SUPPLIERS.wholesale, lead: 4, rate: 7.8 },
  { name: "Baked beans 410g", sku: "GRC-BEAN-410", category: "Groceries", cost: 12, price: 17, qty: 26, min: 10, supplier: SUPPLIERS.wholesale, lead: 4, rate: 1.8 },
  { name: "Dishwashing liquid 750ml", sku: "HSH-DISH-750", category: "Household", cost: 21, price: 32, qty: 12, min: 6, supplier: SUPPLIERS.home, lead: 5, rate: 0.7 },
  { name: "Toilet paper 9-pack", sku: "HSH-TP-9", category: "Household", cost: 48, price: 65, qty: 5, min: 6, supplier: SUPPLIERS.home, lead: 5, rate: 0.9 },
  { name: "Bath soap 175g", sku: "PRC-SOAP-175", category: "Personal care", cost: 9, price: 15, qty: 30, min: 10, supplier: SUPPLIERS.home, lead: 5, rate: 1.1 },
  { name: "Household candles 6-pack", sku: "HSH-CNDL-6", category: "Household", cost: 18, price: 29, qty: 140, min: 10, supplier: SUPPLIERS.home, lead: 5, rate: 0.6 },
  { name: "Matches 10-box", sku: "HSH-MTCH-10", category: "Household", cost: 11, price: 18, qty: 24, min: 5, supplier: SUPPLIERS.home, lead: 5, rate: 0.3, silentFor: 38 },
  { name: "Peanut butter 400g", sku: "GRC-PNUT-400", category: "Groceries", cost: 33, price: 46, qty: 12, min: 4, supplier: SUPPLIERS.wholesale, lead: 4, rate: 0, age: 2, expected: 1, description: "New product, no sales yet." },
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Poisson-ish integer sample around `mean` (good enough for demo data). */
function sample(rand: () => number, mean: number): number {
  if (mean <= 0) return 0;
  const L = Math.exp(-Math.min(mean, 30));
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rand();
  } while (p > L && k < 200);
  return k - 1;
}

// Friday/Saturday are busier, Sunday quieter.
const WEEKDAY = [0.75, 0.95, 0.95, 1, 1.05, 1.3, 1.25];

export interface DemoData {
  products: Product[];
  movements: StockMovement[];
  activities: Activity[];
}

export function generateDemoData(storeId: string, now = new Date()): DemoData {
  const rand = mulberry32(20261130);
  const today = startOfDay(now).getTime();
  const products: Product[] = [];
  const movements: StockMovement[] = [];
  const activities: Activity[] = [];
  const HISTORY = 60;

  for (const item of ITEMS) {
    const age = item.age ?? 75;
    const created = new Date(today - age * DAY_MS + 8 * 3600_000);
    const product: Product = {
      id: uid(),
      storeId,
      name: item.name,
      sku: item.sku,
      category: item.category,
      description: item.description ?? "",
      costPrice: item.cost,
      sellingPrice: item.price,
      quantity: item.qty,
      minStock: item.min,
      supplier: item.supplier,
      leadTimeDays: item.lead,
      expectedDailySales: item.expected ?? 0,
      imageUrl: "",
      createdAt: created.toISOString(),
      updatedAt: created.toISOString(),
    };

    // Simulate backwards from today so the final quantity matches `qty`.
    const productMoves: StockMovement[] = [];
    let stock = item.qty;
    const days = Math.min(HISTORY, age);
    for (let d = 0; d < days; d++) {
      const dayStart = today - d * DAY_MS;
      const date = new Date(dayStart);
      const silent = item.silentFor !== undefined && d < item.silentFor;
      // Today is partial: only count sales up to "now".
      const dayFraction = d === 0 ? Math.min(1, (now.getTime() - dayStart) / DAY_MS) : 1;
      const multiplier = (d < 7 ? item.recent ?? 1 : 1) * WEEKDAY[date.getDay()];
      const sold = silent ? 0 : sample(rand, item.rate * multiplier * dayFraction);
      if (sold > 0) {
        const at = new Date(dayStart + (9 + rand() * 9 * dayFraction) * 3600_000);
        if (at.getTime() > now.getTime()) at.setTime(now.getTime() - 60_000);
        productMoves.push({
          id: uid(),
          storeId,
          productId: product.id,
          type: "sale",
          quantity: -sold,
          unitPrice: item.price,
          note: "",
          createdAt: at.toISOString(),
        });
        stock += sold;
      }
      // A restock happened earlier if stock would be needed: model a delivery
      // whenever going back in time leaves more stock than a typical order.
      const orderSize = Math.max(item.min * 2, Math.ceil(item.rate * (item.lead + 7)));
      if (stock > orderSize + item.min && d > 0 && rand() < 0.5) {
        const at = new Date(dayStart + 7.5 * 3600_000);
        productMoves.push({
          id: uid(),
          storeId,
          productId: product.id,
          type: "restock",
          quantity: orderSize,
          unitPrice: item.cost,
          note: `Delivery from ${item.supplier}`,
          createdAt: at.toISOString(),
        });
        stock -= orderSize;
      }
    }
    productMoves.push({
      id: uid(),
      storeId,
      productId: product.id,
      type: "initial",
      quantity: Math.max(0, stock),
      unitPrice: item.cost,
      note: "Opening stock",
      createdAt: created.toISOString(),
    });

    const last = productMoves.reduce(
      (a, m) => (m.createdAt > a ? m.createdAt : a),
      product.createdAt
    );
    product.updatedAt = last;
    products.push(product);
    movements.push(...productMoves);

    for (const m of productMoves) {
      if (m.type === "restock" && new Date(m.createdAt).getTime() > today - 10 * DAY_MS) {
        activities.push({
          ...makeActivity(storeId, "restock", product, `${m.note}: +${m.quantity} × ${product.name}`),
          createdAt: m.createdAt,
        });
      }
    }
    if (age <= 10) {
      activities.push({
        ...makeActivity(storeId, "product_added", product, `Added ${product.name} with ${item.qty} units`),
        createdAt: product.createdAt,
      });
    }
  }

  // Recent sales as individual activity entries (latest few only).
  const recentSales = movements
    .filter((m) => m.type === "sale")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 12);
  const byId = new Map(products.map((p) => [p.id, p]));
  for (const m of recentSales) {
    const p = byId.get(m.productId)!;
    activities.push({
      ...makeActivity(storeId, "sale", p, `Sold ${-m.quantity} × ${p.name}`),
      createdAt: m.createdAt,
    });
  }
  activities.push(
    makeActivity(storeId, "system", null, "Demo store loaded with 60 days of sales history", now)
  );

  activities.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  movements.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { products, movements, activities };
}
