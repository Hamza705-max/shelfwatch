import type {
  Activity,
  AlertState,
  AlertStatus,
  Category,
  MovementInput,
  Product,
  ProductInput,
  Snapshot,
  StockMovement,
  Store,
  StoreInput,
  StoreSettings,
} from "@/types";
import { CATEGORIES } from "@/types";
import {
  applyMovement,
  createProduct,
  defaultSettings,
  defaultStoreInput,
  makeActivity,
  makeStore,
  updateProduct,
  validateStore,
  uid,
  MAX_INLINE_IMAGE_CHARS,
  applyBatch,
  prepareImport,
  ValidationError,
  type BatchInput,
} from "@/lib/domain";
import { DAY_MS } from "@/lib/forecast";
import { blobToDataUrl, resizeImage } from "@/lib/image";
import { generateDemoData } from "@/lib/seed";
import type { InventoryRepository } from "./repository";

const KEY = "shelfwatch:v2";
const MAX_HISTORY_DAYS = 180;
const MAX_ACTIVITIES = 200;

interface LocalDb {
  stores: Store[];
  settings: Record<string, StoreSettings>;
  products: Product[];
  movements: StockMovement[];
  activities: Activity[];
  alertStates: AlertState[];
}

function emptyDb(): LocalDb {
  return { stores: [], settings: {}, products: [], movements: [], activities: [], alertStates: [] };
}

class NotFoundError extends Error {}

/** Import data saved by ShelfWatch v1 (single-store, no sales history). */
function migrateV1(db: LocalDb): boolean {
  const raw = localStorage.getItem("shelfwatch_products");
  if (!raw) return false;
  try {
    const old = JSON.parse(raw) as Array<Record<string, unknown>>;
    if (!Array.isArray(old) || old.length === 0) return false;
    const store = makeStore({ ...defaultStoreInput(), currency: "USD" });
    db.stores.push(store);
    db.settings[store.id] = { ...defaultSettings(store.id), onboardingComplete: true };
    const now = new Date().toISOString();
    old.forEach((o, i) => {
      const category = (CATEGORIES as readonly string[]).includes(String(o.category))
        ? (o.category as Category)
        : "Other";
      const price = Number(o.price) || 0;
      db.products.push({
        id: String(o.id ?? uid()),
        storeId: store.id,
        name: String(o.name ?? "Product"),
        sku: `SKU-${String(i + 1).padStart(4, "0")}`,
        category,
        description: "",
        costPrice: price,
        sellingPrice: price,
        quantity: Math.max(0, Math.trunc(Number(o.quantity) || 0)),
        minStock: Math.max(0, Math.trunc(Number(o.lowStockThreshold) || 0)),
        supplier: "",
        leadTimeDays: 3,
        expectedDailySales: Number(o.averageDailySales) || 0,
        imageUrl: String(o.image ?? "").startsWith("https://") ? String(o.image) : "",
        createdAt: String(o.createdAt ?? now),
        updatedAt: String(o.updatedAt ?? now),
      });
    });
    db.activities.push(
      makeActivity(store.id, "system", null, "Imported products from the previous version. Set cost prices to get accurate stock values.")
    );
    ["shelfwatch_products", "shelfwatch_activities", "shelfwatch_seeded", "shelfwatch_settings"].forEach(
      (k) => localStorage.removeItem(k)
    );
    return true;
  } catch {
    return false;
  }
}

/** Short artificial delay so loading states are exercised like a real API. */
const tick = () => new Promise((r) => setTimeout(r, 0));

export class LocalRepository implements InventoryRepository {
  readonly kind = "local" as const;

  private read(): LocalDb {
    if (typeof window === "undefined") return emptyDb();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return { ...emptyDb(), ...(JSON.parse(raw) as LocalDb) };
    } catch {
      /* corrupted storage: start fresh below */
    }
    const db = emptyDb();
    if (!migrateV1(db)) {
      const store = makeStore({ ...defaultStoreInput(), name: "Corner Shop", location: "Main Road" });
      db.stores.push(store);
      db.settings[store.id] = defaultSettings(store.id);
      const demo = generateDemoData(store.id);
      db.products.push(...demo.products);
      db.movements.push(...demo.movements);
      db.activities.push(...demo.activities);
    }
    this.write(db);
    return db;
  }

  private write(db: LocalDb) {
    const cutoff = new Date(Date.now() - MAX_HISTORY_DAYS * DAY_MS).toISOString();
    db.movements = db.movements.filter((m) => m.type === "initial" || m.createdAt >= cutoff);
    const byStore = new Map<string, Activity[]>();
    for (const a of db.activities) {
      const list = byStore.get(a.storeId) ?? [];
      list.push(a);
      byStore.set(a.storeId, list);
    }
    db.activities = [...byStore.values()].flatMap((list) =>
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, MAX_ACTIVITIES)
    );
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
      throw new Error("Browser storage is full. Export your data or connect the cloud backend.");
    }
  }

  private mutate<T>(fn: (db: LocalDb) => T): T {
    const db = this.read();
    const result = fn(db);
    this.write(db);
    return result;
  }

  private requireStore(db: LocalDb, storeId: string): Store {
    const store = db.stores.find((s) => s.id === storeId);
    if (!store) throw new NotFoundError("Store not found");
    return store;
  }

  async listStores() {
    await tick();
    return this.read().stores;
  }

  async createStore(input: StoreInput) {
    await tick();
    return this.mutate((db) => {
      const store = makeStore(input);
      db.stores.push(store);
      db.settings[store.id] = { ...defaultSettings(store.id), onboardingComplete: true };
      db.activities.push(makeActivity(store.id, "system", null, `Created store ${store.name}`));
      return store;
    });
  }

  async updateStore(id: string, input: StoreInput) {
    await tick();
    return this.mutate((db) => {
      const store = this.requireStore(db, id);
      Object.assign(store, validateStore(input));
      return { ...store };
    });
  }

  async loadSnapshot(storeId: string): Promise<Snapshot> {
    await tick();
    const db = this.read();
    const store = this.requireStore(db, storeId);
    return {
      store,
      settings: { ...defaultSettings(storeId), ...db.settings[storeId] },
      products: db.products.filter((p) => p.storeId === storeId),
      movements: db.movements.filter((m) => m.storeId === storeId),
      activities: db.activities.filter((a) => a.storeId === storeId),
      alertStates: db.alertStates.filter((a) => a.storeId === storeId),
    };
  }

  async createProduct(storeId: string, input: ProductInput) {
    await tick();
    return this.mutate((db) => {
      this.requireStore(db, storeId);
      const change = createProduct(storeId, input, db.products.filter((p) => p.storeId === storeId));
      db.products.push(change.product);
      if (change.movement) db.movements.push(change.movement);
      db.activities.push(change.activity);
      return change;
    });
  }

  async updateProduct(storeId: string, id: string, input: ProductInput) {
    await tick();
    return this.mutate((db) => {
      const idx = db.products.findIndex((p) => p.id === id && p.storeId === storeId);
      if (idx < 0) throw new NotFoundError("Product not found");
      const change = updateProduct(
        db.products[idx],
        input,
        db.products.filter((p) => p.storeId === storeId)
      );
      db.products[idx] = change.product;
      if (change.movement) db.movements.push(change.movement);
      db.activities.push(change.activity);
      return change;
    });
  }

  async deleteProducts(storeId: string, ids: string[]) {
    await tick();
    this.mutate((db) => {
      const remove = new Set(ids);
      const removed = db.products.filter((p) => p.storeId === storeId && remove.has(p.id));
      db.products = db.products.filter((p) => !(p.storeId === storeId && remove.has(p.id)));
      db.movements = db.movements.filter((m) => !remove.has(m.productId));
      db.alertStates = db.alertStates.filter((a) => !remove.has(a.key.split(":")[0]));
      db.activities.push(
        makeActivity(
          storeId,
          "product_deleted",
          removed.length === 1 ? removed[0] : null,
          removed.length === 1
            ? `Deleted ${removed[0].name}`
            : `Deleted ${removed.length} products`
        )
      );
    });
  }

  async recordMovement(storeId: string, input: MovementInput) {
    await tick();
    return this.mutate((db) => {
      const idx = db.products.findIndex((p) => p.id === input.productId && p.storeId === storeId);
      if (idx < 0) throw new NotFoundError("Product not found");
      const change = applyMovement(db.products[idx], input);
      db.products[idx] = change.product;
      db.movements.push(change.movement!);
      db.activities.push(change.activity);
      return change;
    });
  }

  async recordBatch(storeId: string, input: BatchInput) {
    await tick();
    return this.mutate((db) => {
      this.requireStore(db, storeId);
      const change = applyBatch(storeId, db.products.filter((p) => p.storeId === storeId), input);
      const next = new Map(change.products.map((p) => [p.id, p]));
      db.products = db.products.map((p) => next.get(p.id) ?? p);
      db.movements.push(...change.movements);
      db.activities.push(change.activity);
      return change;
    });
  }

  async importProducts(storeId: string, rows: ProductInput[]) {
    await tick();
    return this.mutate((db) => {
      this.requireStore(db, storeId);
      const existing = db.products.filter((p) => p.storeId === storeId);
      const { changes, errors } = prepareImport(storeId, rows, existing);
      if (errors.length) throw new ValidationError({ rows: `Row ${errors[0].row}: ${Object.values(errors[0].fields)[0]}` });
      for (const c of changes) {
        db.products.push(c.product);
        if (c.movement) db.movements.push(c.movement);
      }
      db.activities.push(makeActivity(storeId, "product_added", null, `Imported ${changes.length} products`));
      return { imported: changes.length };
    });
  }

  async setAlertState(storeId: string, key: string, status: AlertStatus, quantityAtAction: number) {
    await tick();
    return this.mutate((db) => {
      const state: AlertState = {
        key,
        storeId,
        status,
        quantityAtAction,
        createdAt: new Date().toISOString(),
      };
      db.alertStates = db.alertStates.filter((a) => !(a.storeId === storeId && a.key === key));
      db.alertStates.push(state);
      return state;
    });
  }

  async saveSettings(storeId: string, settings: StoreSettings) {
    await tick();
    return this.mutate((db) => {
      this.requireStore(db, storeId);
      const next = { ...defaultSettings(storeId), ...settings, storeId };
      db.settings[storeId] = next;
      return next;
    });
  }

  async loadDemoData(storeId: string) {
    await tick();
    this.mutate((db) => {
      this.requireStore(db, storeId);
      this.wipe(db, storeId);
      const demo = generateDemoData(storeId);
      db.products.push(...demo.products);
      db.movements.push(...demo.movements);
      db.activities.push(...demo.activities);
    });
  }

  /** Browser-only mode keeps a small inline copy of the photo on the product. */
  async uploadImage(_storeId: string, photo: Blob) {
    const small = await resizeImage(photo, 480, 0.72);
    const url = await blobToDataUrl(small);
    if (url.length > MAX_INLINE_IMAGE_CHARS) throw new Error("Photo is too large to keep on this device");
    return url;
  }

  /** Browser-only mode links to the photo directly. */
  async importImage(_storeId: string, url: string) {
    return url;
  }

  async clearInventory(storeId: string) {
    await tick();
    this.mutate((db) => {
      this.requireStore(db, storeId);
      this.wipe(db, storeId);
      db.activities.push(makeActivity(storeId, "system", null, "Cleared all products and history"));
    });
  }

  private wipe(db: LocalDb, storeId: string) {
    db.products = db.products.filter((p) => p.storeId !== storeId);
    db.movements = db.movements.filter((m) => m.storeId !== storeId);
    db.activities = db.activities.filter((a) => a.storeId !== storeId);
    db.alertStates = db.alertStates.filter((a) => a.storeId !== storeId);
  }
}
