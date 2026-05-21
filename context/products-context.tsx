"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import { DEFAULT_LOW_STOCK_THRESHOLD } from "@/lib/constants";
import { exportProductsToCsv } from "@/lib/export";
import { isLowStock } from "@/lib/predictions";
import { filterByStock, sortProducts } from "@/lib/sort-products";
import { seedDemoData } from "@/lib/seed";
import {
  addActivity,
  clearAllData,
  getActivities,
  getProducts,
  getSettings,
  isSeeded,
  saveProducts,
  saveSettings,
} from "@/lib/storage";
import type {
  Activity,
  AppSettings,
  InventoryStats,
  Product,
  ProductInput,
  SortOption,
  StockFilter,
  ViewMode,
} from "@/types";

interface ProductsContextValue {
  products: Product[];
  filteredProducts: Product[];
  activities: Activity[];
  settings: AppSettings;
  loaded: boolean;
  search: string;
  setSearch: (v: string) => void;
  categoryFilter: string;
  setCategoryFilter: (v: string) => void;
  stockFilter: StockFilter;
  setStockFilter: (v: StockFilter) => void;
  sort: SortOption;
  setSort: (v: SortOption) => void;
  viewMode: ViewMode;
  setViewMode: (v: ViewMode) => void;
  addProduct: (input: ProductInput) => void;
  updateProduct: (id: string, input: ProductInput) => void;
  deleteProduct: (id: string) => void;
  adjustStock: (id: string, delta: number) => void;
  duplicateProduct: (id: string) => void;
  exportCsv: () => void;
  resetDemo: () => void;
  clearInventory: () => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  completeOnboarding: () => void;
  stats: InventoryStats;
  lowStockProducts: Product[];
  outOfStockProducts: Product[];
  refresh: () => void;
}

const ProductsContext = createContext<ProductsContextValue | null>(null);

export function ProductsProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [settings, setSettings] = useState<AppSettings>(getSettings());
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [sort, setSort] = useState<SortOption>("urgency");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  const refresh = useCallback(() => {
    setProducts(getProducts());
    setActivities(getActivities());
    setSettings(getSettings());
  }, []);

  useEffect(() => {
    if (!isSeeded()) seedDemoData();
    refresh();
    setLoaded(true);
  }, [refresh]);

  const persist = useCallback((next: Product[]) => {
    saveProducts(next);
    setProducts(next);
  }, []);

  const addProduct = useCallback(
    (input: ProductInput) => {
      const now = new Date().toISOString();
      const product: Product = {
        ...input,
        id: crypto.randomUUID(),
        lowStockThreshold:
          input.lowStockThreshold ||
          settings.defaultLowStockThreshold ||
          DEFAULT_LOW_STOCK_THRESHOLD,
        createdAt: now,
        updatedAt: now,
      };
      persist([...getProducts(), product]);
      addActivity({
        type: "add",
        productId: product.id,
        productName: product.name,
        message: `Added ${product.name} (${product.quantity} units)`,
      });
      refresh();
      toast.success(`${product.name} added`);
    },
    [persist, refresh, settings.defaultLowStockThreshold]
  );

  const updateProduct = useCallback(
    (id: string, input: ProductInput) => {
      const next = getProducts().map((p) =>
        p.id === id
          ? { ...p, ...input, updatedAt: new Date().toISOString() }
          : p
      );
      const updated = next.find((p) => p.id === id);
      persist(next);
      if (updated) {
        addActivity({
          type: "edit",
          productId: id,
          productName: updated.name,
          message: `Updated ${updated.name}`,
        });
        refresh();
        toast.success(`${updated.name} saved`);
      }
    },
    [persist, refresh]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      const product = getProducts().find((p) => p.id === id);
      persist(getProducts().filter((p) => p.id !== id));
      if (product) {
        addActivity({
          type: "delete",
          productId: id,
          productName: product.name,
          message: `Removed ${product.name}`,
        });
        refresh();
        toast.success(`${product.name} deleted`);
      }
    },
    [persist, refresh]
  );

  const adjustStock = useCallback(
    (id: string, delta: number) => {
      const product = getProducts().find((p) => p.id === id);
      if (!product) return;
      const newQty = Math.max(0, product.quantity + delta);
      const next = getProducts().map((p) =>
        p.id === id
          ? { ...p, quantity: newQty, updatedAt: new Date().toISOString() }
          : p
      );
      persist(next);
      addActivity({
        type: "stock_adjust",
        productId: id,
        productName: product.name,
        message: `${product.name}: ${product.quantity} → ${newQty} units`,
      });
      refresh();
      toast.success(`${product.name}: ${newQty} in stock`);
    },
    [persist, refresh]
  );

  const duplicateProduct = useCallback(
    (id: string) => {
      const product = getProducts().find((p) => p.id === id);
      if (!product) return;
      const now = new Date().toISOString();
      const copy: Product = {
        ...product,
        id: crypto.randomUUID(),
        name: `${product.name} (copy)`,
        createdAt: now,
        updatedAt: now,
      };
      persist([...getProducts(), copy]);
      addActivity({
        type: "add",
        productId: copy.id,
        productName: copy.name,
        message: `Duplicated from ${product.name}`,
      });
      refresh();
      toast.success("Product duplicated");
    },
    [persist, refresh]
  );

  const exportCsv = useCallback(() => {
    exportProductsToCsv(getProducts());
    toast.success("Inventory exported to CSV");
  }, []);

  const resetDemo = useCallback(() => {
    clearAllData();
    seedDemoData();
    refresh();
    toast.success("Demo inventory restored");
  }, [refresh]);

  const clearInventory = useCallback(() => {
    saveProducts([]);
    addActivity({
      type: "delete",
      productId: "all",
      productName: "Inventory",
      message: "Cleared all products",
    });
    refresh();
    toast.success("Inventory cleared");
  }, [refresh]);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    const next = { ...getSettings(), ...partial };
    saveSettings(next);
    setSettings(next);
    toast.success("Settings saved");
  }, []);

  const completeOnboarding = useCallback(() => {
    const next = { ...getSettings(), onboardingComplete: true };
    saveSettings(next);
    setSettings(next);
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = products.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchesCategory =
        categoryFilter === "all" || p.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
    list = filterByStock(list, stockFilter);
    return sortProducts(list, sort);
  }, [products, search, categoryFilter, stockFilter, sort]);

  const stats: InventoryStats = useMemo(() => {
    const lowStockCount = products.filter(isLowStock).length;
    const outOfStockCount = products.filter((p) => p.quantity === 0).length;
    const inventoryValue = products.reduce(
      (sum, p) => sum + p.quantity * p.price,
      0
    );
    const totalUnits = products.reduce((sum, p) => sum + p.quantity, 0);
    return {
      totalProducts: products.length,
      lowStockCount,
      inventoryValue,
      outOfStockCount,
      healthyCount: products.filter(
        (p) => p.quantity > 0 && !isLowStock(p)
      ).length,
      totalUnits,
    };
  }, [products]);

  const lowStockProducts = useMemo(
    () => sortProducts(products.filter(isLowStock), "urgency"),
    [products]
  );

  const outOfStockProducts = useMemo(
    () => products.filter((p) => p.quantity === 0),
    [products]
  );

  const value: ProductsContextValue = {
    products,
    filteredProducts,
    activities,
    settings,
    loaded,
    search,
    setSearch,
    categoryFilter,
    setCategoryFilter,
    stockFilter,
    setStockFilter,
    sort,
    setSort,
    viewMode,
    setViewMode,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    duplicateProduct,
    exportCsv,
    resetDemo,
    clearInventory,
    updateSettings,
    completeOnboarding,
    stats,
    lowStockProducts,
    outOfStockProducts,
    refresh,
  };

  return (
    <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>
  );
}

export function useProducts() {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error("useProducts must be used within ProductsProvider");
  return ctx;
}
