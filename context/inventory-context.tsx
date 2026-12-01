"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { getRepository } from "@/lib/data";
import { ValidationError, type BatchChange, type BatchInput, type ProductChange } from "@/lib/domain";
import { forecastAll, type ProductForecast } from "@/lib/forecast";
import {
  buildAlerts,
  isAlertSuppressed,
  type InventoryAlert,
} from "@/lib/alerts";
import { inventoryValue } from "@/lib/analytics";
import { exportProductsCsv } from "@/lib/export";
import { resizeImage } from "@/lib/image";
import type {
  MovementInput,
  Product,
  ProductInput,
  Snapshot,
  Store,
  StoreInput,
  StoreSettings,
} from "@/types";

const ACTIVE_STORE_KEY = "shelfwatch:activeStore";

export type StockActionType = "sale" | "restock" | "adjustment";

export interface InventoryStats {
  totalProducts: number;
  totalUnits: number;
  inventoryValue: number;
  retailValue: number;
  lowStock: number;
  outOfStock: number;
  inStock: number;
}

interface InventoryContextValue {
  /** "setup": signed in but no shop yet (show the shop setup screen). */
  status: "loading" | "ready" | "error" | "setup";
  error: string | null;
  backend: "local" | "cloudflare";
  stores: Store[];
  store: Store | null;
  settings: StoreSettings | null;
  products: Product[];
  snapshot: Snapshot | null;
  forecasts: Map<string, ProductForecast>;
  alerts: InventoryAlert[];
  allAlerts: InventoryAlert[];
  stats: InventoryStats;
  now: Date;
  retry: () => void;
  switchStore: (id: string) => void;
  createStore: (input: StoreInput) => Promise<Store>;
  /** Create the account's first shop, optionally filled with sample data. */
  setupFirstStore: (input: StoreInput, withDemoData: boolean) => Promise<void>;
  updateStore: (input: StoreInput) => Promise<void>;
  createProduct: (input: ProductInput) => Promise<Product>;
  updateProduct: (id: string, input: ProductInput) => Promise<Product>;
  deleteProducts: (ids: string[]) => Promise<void>;
  recordMovement: (input: MovementInput) => Promise<void>;
  /** Till basket or supplier delivery: all lines or none. Shows its own toast. */
  recordBatch: (input: BatchInput) => Promise<BatchChange>;
  /** Add many products at once (CSV import). */
  importProducts: (rows: ProductInput[]) => Promise<number>;
  resolveAlert: (alert: InventoryAlert) => Promise<void>;
  dismissAlert: (alert: InventoryAlert) => Promise<void>;
  saveSettings: (partial: Partial<StoreSettings>, quiet?: boolean) => Promise<void>;
  loadDemoData: () => Promise<void>;
  clearInventory: () => Promise<void>;
  exportCsv: (ids?: string[]) => void;
  /** Resize and save a product photo; returns the URL to put on the product. */
  uploadImage: (photo: Blob) => Promise<string>;
  /** Copy a product-database photo into the shop's storage. */
  importImage: (url: string) => Promise<string>;
  // Global dialogs, so any page can open them.
  productForm: { mode: "create"; prefill?: Partial<ProductInput> } | { mode: "edit"; productId: string } | null;
  openProductForm: (productId?: string, prefill?: Partial<ProductInput>) => void;
  closeProductForm: () => void;
  stockAction: { productId: string; type: StockActionType; quantity?: number } | null;
  openStockAction: (productId: string, type: StockActionType, quantity?: number) => void;
  closeStockAction: () => void;
  detailProductId: string | null;
  viewProduct: (productId: string) => void;
  closeProduct: () => void;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return "Something went wrong";
}

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const repo = useMemo(() => getRepository(), []);
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "setup">("loading");
  const [error, setError] = useState<string | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [productForm, setProductForm] = useState<InventoryContextValue["productForm"]>(null);
  const [stockAction, setStockAction] = useState<InventoryContextValue["stockAction"]>(null);
  const [detailProductId, setDetailProductId] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const storeIdRef = useRef<string | null>(null);

  // Re-evaluate time-based forecasts every minute.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  /** Fetch stores + the active store's snapshot. No state changes here. */
  const fetchAll = useCallback(
    async (preferredId?: string) => {
        let list = await repo.listStores();
        // A new account has no shop yet: the setup screen creates the first one.
        if (list.length === 0 && repo.kind === "cloudflare") return { list, snap: null };
        if (list.length === 0) {
          const created = await repo.createStore({
            name: "My Shop",
            location: "",
            phone: "",
            email: "",
            currency: "ZAR",
            businessType: "Convenience store",
            registrationNumber: "",
          });
          await repo.saveSettings(created.id, {
            ...(await repo.loadSnapshot(created.id)).settings,
            onboardingComplete: false,
          });
          list = [created];
        }
        const saved = preferredId ?? localStorage.getItem(ACTIVE_STORE_KEY);
        const active = list.find((s) => s.id === saved) ?? list[0];
        const snap = await repo.loadSnapshot(active.id);
        return { list, snap };
    },
    [repo]
  );

  const apply = useCallback((r: { list: Store[]; snap: Snapshot | null }) => {
    if (!r.snap) {
      storeIdRef.current = null;
      setStores([]);
      setSnapshot(null);
      setStatus("setup");
      return;
    }
    storeIdRef.current = r.snap.store.id;
    localStorage.setItem(ACTIVE_STORE_KEY, r.snap.store.id);
    setStores(r.list);
    setSnapshot(r.snap);
    setStatus("ready");
  }, []);

  const fail = useCallback((e: unknown) => {
    setError(errorMessage(e));
    setStatus("error");
  }, []);

  const load = useCallback(
    async (preferredId?: string) => {
      setStatus("loading");
      setError(null);
      try {
        apply(await fetchAll(preferredId));
      } catch (e) {
        fail(e);
      }
    },
    [fetchAll, apply, fail]
  );

  useEffect(() => {
    fetchAll().then(apply, fail);
  }, [fetchAll, apply, fail]);

  const storeId = snapshot?.store.id ?? null;

  const requireStore = useCallback(() => {
    if (!storeIdRef.current) throw new Error("No store selected");
    return storeIdRef.current;
  }, []);

  /** Merge a product change returned by the repository into local state. */
  const applyChange = useCallback((change: ProductChange) => {
    setSnapshot((s) => {
      if (!s) return s;
      const exists = s.products.some((p) => p.id === change.product.id);
      return {
        ...s,
        products: exists
          ? s.products.map((p) => (p.id === change.product.id ? change.product : p))
          : [...s.products, change.product],
        movements: change.movement ? [...s.movements, change.movement] : s.movements,
        activities: [change.activity, ...s.activities],
      };
    });
  }, []);

  /** Run a mutation; validation errors are re-thrown for forms to display. */
  const run = useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<T> => {
      try {
        const result = await fn();
        if (success) toast.success(success);
        return result;
      } catch (e) {
        if (!(e instanceof ValidationError)) toast.error(errorMessage(e));
        throw e;
      }
    },
    []
  );

  const switchStore = useCallback((id: string) => void load(id), [load]);

  const createStore = useCallback(
    (input: StoreInput) =>
      run(async () => {
        const store = await repo.createStore(input);
        await load(store.id);
        return store;
      }, `Switched to ${input.name}`),
    [repo, run, load]
  );

  const setupFirstStore = useCallback(
    (input: StoreInput, withDemoData: boolean) =>
      run(async () => {
        const store = await repo.createStore(input);
        if (withDemoData) await repo.loadDemoData(store.id);
        await load(store.id);
      }, `${input.name.trim()} is ready`),
    [repo, run, load]
  );

  const updateStore = useCallback(
    (input: StoreInput) =>
      run(async () => {
        const updated = await repo.updateStore(requireStore(), input);
        setStores((list) => list.map((s) => (s.id === updated.id ? updated : s)));
        setSnapshot((s) => (s ? { ...s, store: updated } : s));
      }, "Store profile saved"),
    [repo, run, requireStore]
  );

  const createProduct = useCallback(
    (input: ProductInput) =>
      run(async () => {
        const change = await repo.createProduct(requireStore(), input);
        applyChange(change);
        return change.product;
      }, `${input.name.trim()} added`),
    [repo, run, requireStore, applyChange]
  );

  const updateProduct = useCallback(
    (id: string, input: ProductInput) =>
      run(async () => {
        const change = await repo.updateProduct(requireStore(), id, input);
        applyChange(change);
        return change.product;
      }, "Product saved"),
    [repo, run, requireStore, applyChange]
  );

  const deleteProducts = useCallback(
    (ids: string[]) =>
      run(
        async () => {
          await repo.deleteProducts(requireStore(), ids);
          const snap = await repo.loadSnapshot(requireStore());
          setSnapshot(snap);
        },
        ids.length === 1 ? "Product deleted" : `${ids.length} products deleted`
      ),
    [repo, run, requireStore]
  );

  const recordMovement = useCallback(
    (input: MovementInput) =>
      run(async () => {
        const change = await repo.recordMovement(requireStore(), input);
        applyChange(change);
        const verb =
          input.type === "sale" ? "Sale recorded" : input.type === "restock" ? "Stock received" : "Stock adjusted";
        toast.success(`${verb}: ${change.product.name} now ${change.product.quantity}`);
      }),
    [repo, run, requireStore, applyChange]
  );

  const recordBatch = useCallback(
    (input: BatchInput) =>
      run(async () => {
        const change = await repo.recordBatch(requireStore(), input);
        setSnapshot((s) => {
          if (!s) return s;
          const next = new Map(change.products.map((p) => [p.id, p]));
          return {
            ...s,
            products: s.products.map((p) => next.get(p.id) ?? p),
            movements: [...s.movements, ...change.movements],
            activities: [change.activity, ...s.activities],
          };
        });
        return change;
      }),
    [repo, run, requireStore]
  );

  const importProducts = useCallback(
    (rows: ProductInput[]) =>
      run(async () => {
        const { imported } = await repo.importProducts(requireStore(), rows);
        setSnapshot(await repo.loadSnapshot(requireStore()));
        return imported;
      }),
    [repo, run, requireStore]
  );

  const setAlert = useCallback(
    async (alert: InventoryAlert, statusValue: "resolved" | "dismissed") => {
      await run(async () => {
        const state = await repo.setAlertState(
          requireStore(),
          alert.key,
          statusValue,
          alert.product.quantity
        );
        setSnapshot((s) =>
          s
            ? { ...s, alertStates: [...s.alertStates.filter((a) => a.key !== state.key), state] }
            : s
        );
      }, statusValue === "resolved" ? "Alert marked as resolved" : "Alert dismissed for 24 hours");
    },
    [repo, run, requireStore]
  );

  const resolveAlert = useCallback((a: InventoryAlert) => setAlert(a, "resolved"), [setAlert]);
  const dismissAlert = useCallback((a: InventoryAlert) => setAlert(a, "dismissed"), [setAlert]);

  const saveSettings = useCallback(
    (partial: Partial<StoreSettings>, quiet = false) =>
      run(async () => {
        const current = snapshot?.settings;
        if (!current) throw new Error("Settings not loaded");
        const saved = await repo.saveSettings(requireStore(), { ...current, ...partial });
        setSnapshot((s) => (s ? { ...s, settings: saved } : s));
      }, quiet ? undefined : "Settings saved"),
    [repo, run, requireStore, snapshot?.settings]
  );

  const loadDemoData = useCallback(
    () =>
      run(async () => {
        await repo.loadDemoData(requireStore());
        setSnapshot(await repo.loadSnapshot(requireStore()));
      }, "Demo inventory loaded"),
    [repo, run, requireStore]
  );

  const clearInventory = useCallback(
    () =>
      run(async () => {
        await repo.clearInventory(requireStore());
        setSnapshot(await repo.loadSnapshot(requireStore()));
      }, "Inventory cleared"),
    [repo, run, requireStore]
  );

  const settings = snapshot?.settings ?? null;
  const products = useMemo(() => snapshot?.products ?? [], [snapshot?.products]);
  const movements = useMemo(() => snapshot?.movements ?? [], [snapshot?.movements]);

  const forecasts = useMemo(
    () =>
      forecastAll(products, movements, {
        now,
        windowDays: settings?.forecastWindowDays,
        safetyStockDays: settings?.safetyStockDays,
        orderCycleDays: settings?.orderCycleDays,
      }),
    [products, movements, now, settings?.forecastWindowDays, settings?.safetyStockDays, settings?.orderCycleDays]
  );

  const allAlerts = useMemo(
    () =>
      buildAlerts(products, forecasts, movements, {
        overstockDays: settings?.overstockDays ?? 60,
      }),
    [products, forecasts, movements, settings?.overstockDays]
  );

  const alerts = useMemo(
    () => allAlerts.filter((a) => !isAlertSuppressed(a, snapshot?.alertStates ?? [], now)),
    [allAlerts, snapshot?.alertStates, now]
  );

  const stats = useMemo<InventoryStats>(() => {
    let lowStock = 0;
    let outOfStock = 0;
    let totalUnits = 0;
    for (const p of products) {
      totalUnits += Math.max(0, p.quantity);
      if (p.quantity <= 0) outOfStock++;
      else if (p.quantity <= p.minStock) lowStock++;
    }
    return {
      totalProducts: products.length,
      totalUnits,
      inventoryValue: inventoryValue(products, settings?.valuationMethod ?? "cost"),
      retailValue: inventoryValue(products, "retail"),
      lowStock,
      outOfStock,
      inStock: products.length - lowStock - outOfStock,
    };
  }, [products, settings?.valuationMethod]);

  const exportCsv = useCallback(
    (ids?: string[]) => {
      if (!snapshot) return;
      const list = ids ? products.filter((p) => ids.includes(p.id)) : products;
      exportProductsCsv(list, forecasts, snapshot.store);
      toast.success(`Exported ${list.length} product${list.length === 1 ? "" : "s"} to CSV`);
    },
    [snapshot, products, forecasts]
  );

  const value: InventoryContextValue = {
    status,
    error,
    backend: repo.kind,
    stores,
    store: snapshot?.store ?? null,
    settings,
    products,
    snapshot,
    forecasts,
    alerts,
    allAlerts,
    stats,
    now,
    retry: () => void load(storeId ?? undefined),
    switchStore,
    createStore,
    setupFirstStore,
    updateStore,
    createProduct,
    updateProduct,
    deleteProducts,
    recordMovement,
    recordBatch,
    importProducts,
    resolveAlert,
    dismissAlert,
    saveSettings,
    loadDemoData,
    clearInventory,
    exportCsv,
    uploadImage: async (photo) => {
      if (!storeIdRef.current) throw new Error("No store selected");
      // Photos are resized on the device first; repositories may shrink further.
      return repo.uploadImage(storeIdRef.current, await resizeImage(photo));
    },
    importImage: async (url) => {
      if (!storeIdRef.current) throw new Error("No store selected");
      return repo.importImage(storeIdRef.current, url);
    },
    productForm,
    openProductForm: (productId, prefill) =>
      setProductForm(productId ? { mode: "edit", productId } : { mode: "create", prefill }),
    closeProductForm: () => setProductForm(null),
    stockAction,
    openStockAction: (productId, type, quantity) => setStockAction({ productId, type, quantity }),
    closeStockAction: () => setStockAction(null),
    detailProductId,
    viewProduct: setDetailProductId,
    closeProduct: () => setDetailProductId(null),
  };

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error("useInventory must be used within InventoryProvider");
  return ctx;
}
