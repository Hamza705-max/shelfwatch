/* ------------------------------------------------------------------ */
/* Domain types shared by the UI, the local repository and the Worker */
/* ------------------------------------------------------------------ */

export const CATEGORIES = [
  "Beverages",
  "Bakery",
  "Dairy",
  "Groceries",
  "Snacks",
  "Household",
  "Personal care",
  "Airtime & data",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Store {
  id: string;
  name: string;
  location: string;
  phone: string;
  email: string;
  currency: CurrencyCode;
  businessType: string;
  registrationNumber: string;
  createdAt: string;
}

export type StoreInput = Omit<Store, "id" | "createdAt">;

export const CURRENCIES = ["ZAR", "USD", "EUR", "GBP", "KES", "NGN", "BWP"] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export interface Product {
  id: string;
  storeId: string;
  name: string;
  sku: string;
  category: Category;
  description: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  minStock: number;
  supplier: string;
  leadTimeDays: number;
  /** Owner's own guess at daily sales, used only until real sales history exists. */
  expectedDailySales: number;
  imageUrl: string;
  createdAt: string;
  updatedAt: string;
}

export type ProductInput = Omit<
  Product,
  "id" | "storeId" | "createdAt" | "updatedAt"
>;

/** Every change to stock is a movement. Sales history = movements of type "sale". */
export type MovementType = "sale" | "restock" | "adjustment" | "initial";

export interface StockMovement {
  id: string;
  storeId: string;
  productId: string;
  type: MovementType;
  /** Signed change in units: sales are negative, restocks positive. */
  quantity: number;
  /** Selling price (sale) or cost price (restock) per unit at the time. */
  unitPrice: number;
  note: string;
  createdAt: string;
}

export interface MovementInput {
  productId: string;
  type: Exclude<MovementType, "initial">;
  /** Always positive for sale/restock; signed for adjustment. */
  quantity: number;
  note?: string;
}

export type ActivityType =
  | "product_added"
  | "product_updated"
  | "product_deleted"
  | "sale"
  | "restock"
  | "adjustment"
  | "system";

export interface Activity {
  id: string;
  storeId: string;
  type: ActivityType;
  productId: string | null;
  productName: string;
  message: string;
  createdAt: string;
}

export type AlertStatus = "resolved" | "dismissed";

export interface AlertState {
  key: string;
  storeId: string;
  status: AlertStatus;
  /** Stock level when the user acted; a resolved alert re-opens if stock changes. */
  quantityAtAction: number;
  createdAt: string;
}

export type ValuationMethod = "cost" | "retail";

export interface StoreSettings {
  storeId: string;
  defaultMinStock: number;
  defaultLeadTimeDays: number;
  safetyStockDays: number;
  /** How often the owner places orders; orders cover lead time + this many days. */
  orderCycleDays: number;
  forecastWindowDays: number;
  valuationMethod: ValuationMethod;
  overstockDays: number;
  notifyLowStock: boolean;
  notifyPredictedStockout: boolean;
  notifyCritical: boolean;
  notifyDailyDigest: boolean;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  ownerRole: string;
  onboardingComplete: boolean;
}

export interface Snapshot {
  store: Store;
  settings: StoreSettings;
  products: Product[];
  movements: StockMovement[];
  activities: Activity[];
  alertStates: AlertState[];
}
