/**
 * Business rules for changing inventory. Both repositories (browser storage
 * and the Cloudflare Worker) call these, so a sale or restock behaves the same
 * wherever the data lives.
 */

import type {
  Activity,
  ActivityType,
  MovementInput,
  Product,
  ProductInput,
  StockMovement,
  Store,
  StoreInput,
  StoreSettings,
} from "@/types";
import { CATEGORIES, CURRENCIES } from "@/types";

export const uid = () => crypto.randomUUID();

/** Max size of an inline (browser-only mode) photo, as a data URL. */
export const MAX_INLINE_IMAGE_CHARS = 400_000;

/**
 * Product photos may be: an https:// link, a photo stored by the ShelfWatch
 * API (/api/images/<id>), or, in browser-only mode, a small inline image.
 */
export function isAllowedImageUrl(url: string): boolean {
  if (/^https:\/\/\S+$/.test(url)) return url.length <= 2000;
  if (/^\/api\/images\/[0-9a-f-]{36}$/.test(url)) return true;
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url) && url.length <= MAX_INLINE_IMAGE_CHARS;
}

/** The stored-photo id inside an /api/images/<id> URL, if any. */
export function storedImageId(url: string): string | null {
  const m = /^\/api\/images\/([0-9a-f-]{36})$/.exec(url);
  return m ? m[1] : null;
}

export class ValidationError extends Error {
  constructor(public fields: Record<string, string>) {
    super(Object.values(fields)[0] ?? "Invalid input");
    this.name = "ValidationError";
  }
}

export function defaultStoreInput(): StoreInput {
  return {
    name: "My Shop",
    location: "",
    phone: "",
    email: "",
    currency: "ZAR",
    businessType: "Convenience store",
    registrationNumber: "",
  };
}

export function defaultSettings(storeId: string): StoreSettings {
  return {
    storeId,
    defaultMinStock: 10,
    defaultLeadTimeDays: 3,
    safetyStockDays: 3,
    orderCycleDays: 7,
    forecastWindowDays: 28,
    valuationMethod: "cost",
    overstockDays: 60,
    notifyLowStock: true,
    notifyPredictedStockout: true,
    notifyCritical: true,
    notifyDailyDigest: false,
    ownerName: "",
    ownerEmail: "",
    ownerPhone: "",
    ownerRole: "Owner",
    onboardingComplete: false,
  };
}

export function makeStore(input: StoreInput, now = new Date()): Store {
  return { ...validateStore(input), id: uid(), createdAt: now.toISOString() };
}

export function validateStore(input: StoreInput): StoreInput {
  const errors: Record<string, string> = {};
  const name = String(input.name ?? "").trim();
  if (!name) errors.name = "Store name is required";
  if (name.length > 80) errors.name = "Keep the name under 80 characters";
  if (!CURRENCIES.includes(input.currency)) errors.currency = "Choose a currency";
  if (input.email && !/^\S+@\S+\.\S+$/.test(input.email)) errors.email = "Enter a valid email";
  if (Object.keys(errors).length) throw new ValidationError(errors);
  return {
    name,
    location: String(input.location ?? "").trim(),
    phone: String(input.phone ?? "").trim(),
    email: String(input.email ?? "").trim(),
    currency: input.currency,
    businessType: String(input.businessType ?? "").trim(),
    registrationNumber: String(input.registrationNumber ?? "").trim(),
  };
}

function num(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : NaN;
}

/** Validate and normalise a product form. Throws ValidationError. */
export function validateProduct(
  input: ProductInput,
  existing: Product[],
  ignoreId?: string
): ProductInput {
  const errors: Record<string, string> = {};
  const name = String(input.name ?? "").trim();
  const sku = String(input.sku ?? "").trim().toUpperCase();
  const costPrice = num(input.costPrice);
  const sellingPrice = num(input.sellingPrice);
  const quantity = num(input.quantity);
  const minStock = num(input.minStock);
  const leadTimeDays = num(input.leadTimeDays);
  const expectedDailySales = num(input.expectedDailySales ?? 0);

  if (!name) errors.name = "Product name is required";
  else if (name.length > 120) errors.name = "Keep the name under 120 characters";
  if (!sku) errors.sku = "Enter a barcode or product code";
  else if (
    existing.some((p) => p.id !== ignoreId && p.sku.toUpperCase() === sku)
  )
    errors.sku = "Another product already uses this code";
  if (!CATEGORIES.includes(input.category)) errors.category = "Choose a category";
  if (!(costPrice >= 0)) errors.costPrice = "Enter a cost price of 0 or more";
  if (!(sellingPrice >= 0)) errors.sellingPrice = "Enter a selling price of 0 or more";
  else if (costPrice >= 0 && sellingPrice < costPrice)
    errors.sellingPrice = "Selling price is below cost price";
  if (!Number.isInteger(quantity) || quantity < 0)
    errors.quantity = "Enter a whole number of 0 or more";
  if (!Number.isInteger(minStock) || minStock < 0)
    errors.minStock = "Enter a whole number of 0 or more";
  if (!Number.isInteger(leadTimeDays) || leadTimeDays < 0 || leadTimeDays > 120)
    errors.leadTimeDays = "Enter 0–120 days for delivery time";
  if (!(expectedDailySales >= 0))
    errors.expectedDailySales = "Enter 0 or more";
  const imageUrl = String(input.imageUrl ?? "").trim();
  if (imageUrl && !isAllowedImageUrl(imageUrl))
    errors.imageUrl = "Use a photo from your device or an https:// link";

  if (Object.keys(errors).length) throw new ValidationError(errors);

  return {
    name,
    sku,
    category: input.category,
    description: String(input.description ?? "").trim(),
    costPrice: Math.round(costPrice * 100) / 100,
    sellingPrice: Math.round(sellingPrice * 100) / 100,
    quantity,
    minStock,
    supplier: String(input.supplier ?? "").trim(),
    leadTimeDays,
    expectedDailySales,
    imageUrl,
  };
}

export function makeActivity(
  storeId: string,
  type: ActivityType,
  product: Pick<Product, "id" | "name"> | null,
  message: string,
  now = new Date()
): Activity {
  return {
    id: uid(),
    storeId,
    type,
    productId: product?.id ?? null,
    productName: product?.name ?? "",
    message,
    createdAt: now.toISOString(),
  };
}

export interface ProductChange {
  product: Product;
  movement: StockMovement | null;
  activity: Activity;
}

export function createProduct(
  storeId: string,
  raw: ProductInput,
  existing: Product[],
  now = new Date()
): ProductChange {
  const input = validateProduct(raw, existing);
  const iso = now.toISOString();
  const product: Product = { ...input, id: uid(), storeId, createdAt: iso, updatedAt: iso };
  const movement: StockMovement | null =
    input.quantity > 0
      ? {
          id: uid(),
          storeId,
          productId: product.id,
          type: "initial",
          quantity: input.quantity,
          unitPrice: input.costPrice,
          note: "Opening stock",
          createdAt: iso,
        }
      : null;
  return {
    product,
    movement,
    activity: makeActivity(
      storeId,
      "product_added",
      product,
      `Added ${product.name} with ${product.quantity} units`,
      now
    ),
  };
}

/**
 * Update product details. A changed quantity is recorded as an adjustment so
 * sales history and stock levels stay consistent.
 */
export function updateProduct(
  current: Product,
  raw: ProductInput,
  existing: Product[],
  now = new Date()
): ProductChange {
  const input = validateProduct(raw, existing, current.id);
  const iso = now.toISOString();
  const product: Product = { ...current, ...input, updatedAt: iso };
  const delta = input.quantity - current.quantity;
  const movement: StockMovement | null =
    delta !== 0
      ? {
          id: uid(),
          storeId: current.storeId,
          productId: current.id,
          type: "adjustment",
          quantity: delta,
          unitPrice: input.costPrice,
          note: "Edited in product form",
          createdAt: iso,
        }
      : null;
  return {
    product,
    movement,
    activity: makeActivity(
      current.storeId,
      "product_updated",
      product,
      delta !== 0
        ? `Updated ${product.name} (stock ${current.quantity} → ${product.quantity})`
        : `Updated ${product.name}`,
      now
    ),
  };
}

export function applyMovement(
  product: Product,
  input: MovementInput,
  now = new Date()
): ProductChange {
  const qty = Math.trunc(num(input.quantity));
  if (!Number.isFinite(qty) || qty === 0) {
    throw new ValidationError({ quantity: "Enter a quantity other than 0" });
  }
  let delta: number;
  let unitPrice: number;
  let message: string;
  let type: ActivityType;
  switch (input.type) {
    case "sale":
      if (qty < 0) throw new ValidationError({ quantity: "Enter a positive quantity" });
      if (qty > product.quantity)
        throw new ValidationError({
          quantity: `Only ${product.quantity} in stock`,
        });
      delta = -qty;
      unitPrice = product.sellingPrice;
      type = "sale";
      message = `Sold ${qty} × ${product.name}`;
      break;
    case "restock":
      if (qty < 0) throw new ValidationError({ quantity: "Enter a positive quantity" });
      delta = qty;
      unitPrice = product.costPrice;
      type = "restock";
      message = `Restocked ${qty} × ${product.name}`;
      break;
    case "adjustment":
      if (product.quantity + qty < 0)
        throw new ValidationError({ quantity: "Stock can't go below 0" });
      delta = qty;
      unitPrice = product.costPrice;
      type = "adjustment";
      message = `Adjusted ${product.name} by ${qty > 0 ? "+" : ""}${qty}`;
      break;
    default:
      throw new ValidationError({ type: "Unknown movement type" });
  }
  const note = String(input.note ?? "").trim().slice(0, 200);
  const iso = now.toISOString();
  const next: Product = {
    ...product,
    quantity: product.quantity + delta,
    updatedAt: iso,
  };
  return {
    product: next,
    movement: {
      id: uid(),
      storeId: product.storeId,
      productId: product.id,
      type: input.type,
      quantity: delta,
      unitPrice,
      note,
      createdAt: iso,
    },
    activity: makeActivity(
      product.storeId,
      type,
      product,
      `${message} (${product.quantity} → ${next.quantity})${note ? ` · ${note}` : ""}`,
      now
    ),
  };
}
