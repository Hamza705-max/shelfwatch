"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { DEFAULT_LOW_STOCK_THRESHOLD } from "@/lib/constants";
import { isLowStock } from "@/lib/predictions";
import { seedDemoData } from "@/lib/seed";
import {
  addActivity,
  getActivities,
  getProducts,
  isSeeded,
  saveProducts,
} from "@/lib/storage";
import type {
  Activity,
  InventoryStats,
  Product,
  ProductInput,
} from "@/types";

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const refresh = useCallback(() => {
    setProducts(getProducts());
    setActivities(getActivities());
  }, []);

  useEffect(() => {
    if (!isSeeded()) {
      seedDemoData();
    }
    refresh();
    setLoaded(true);
  }, [refresh]);

  const persist = useCallback(
    (next: Product[]) => {
      saveProducts(next);
      setProducts(next);
    },
    []
  );

  const addProduct = useCallback(
    (input: ProductInput) => {
      const now = new Date().toISOString();
      const product: Product = {
        ...input,
        id: crypto.randomUUID(),
        lowStockThreshold:
          input.lowStockThreshold || DEFAULT_LOW_STOCK_THRESHOLD,
        createdAt: now,
        updatedAt: now,
      };
      const next = [...getProducts(), product];
      persist(next);
      addActivity({
        type: "add",
        productId: product.id,
        productName: product.name,
        message: `Added ${product.name} (${product.quantity} units)`,
      });
      refresh();
      toast.success(`${product.name} added to inventory`);
    },
    [persist, refresh]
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
        toast.success(`${updated.name} updated`);
      }
    },
    [persist, refresh]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      const product = getProducts().find((p) => p.id === id);
      const next = getProducts().filter((p) => p.id !== id);
      persist(next);
      if (product) {
        addActivity({
          type: "delete",
          productId: id,
          productName: product.name,
          message: `Removed ${product.name} from inventory`,
        });
        refresh();
        toast.success(`${product.name} deleted`);
      }
    },
    [persist, refresh]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchesCategory =
        categoryFilter === "all" || p.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [products, search, categoryFilter]);

  const stats: InventoryStats = useMemo(() => {
    const lowStockCount = products.filter(isLowStock).length;
    const outOfStockCount = products.filter((p) => p.quantity === 0).length;
    const inventoryValue = products.reduce(
      (sum, p) => sum + p.quantity * p.price,
      0
    );
    return {
      totalProducts: products.length,
      lowStockCount,
      inventoryValue,
      outOfStockCount,
    };
  }, [products]);

  const lowStockProducts = useMemo(
    () => products.filter(isLowStock),
    [products]
  );

  return {
    products,
    filteredProducts,
    activities,
    loaded,
    search,
    setSearch,
    categoryFilter,
    setCategoryFilter,
    addProduct,
    updateProduct,
    deleteProduct,
    stats,
    lowStockProducts,
    refresh,
  };
}
