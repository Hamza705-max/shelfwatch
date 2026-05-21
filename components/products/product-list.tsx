"use client";

import { useState } from "react";
import { PackageOpen } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCard } from "./product-card";
import { ProductTable } from "./product-table";
import { ProductSheet } from "./product-sheet";
import { useProducts } from "@/hooks/use-products";
import type { Product } from "@/types";

export function ProductList() {
  const {
    filteredProducts,
    loaded,
    viewMode,
    updateProduct,
    deleteProduct,
    adjustStock,
    duplicateProduct,
  } = useProducts();
  const [selected, setSelected] = useState<Product | null>(null);

  if (!loaded) {
    return viewMode === "grid" ? (
      <div className="grid gap-4 grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-[5/4] w-full rounded-2xl skeleton-shimmer" />
            <Skeleton className="h-4 w-3/4 skeleton-shimmer" />
          </div>
        ))}
      </div>
    ) : (
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl skeleton-shimmer" />
        ))}
      </div>
    );
  }

  if (filteredProducts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-16 px-6 text-center">
        <PackageOpen className="mb-4 h-14 w-14 text-muted-foreground/40" />
        <h3 className="text-lg font-semibold">No products found</h3>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          Adjust filters or add a new product to your inventory.
        </p>
      </div>
    );
  }

  return (
    <>
      {viewMode === "grid" ? (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filteredProducts.map((product, i) => (
            <div
              key={product.id}
              className="animate-in fade-in slide-in-from-bottom-2 duration-300"
              style={{
                animationDelay: `${Math.min(i, 8) * 40}ms`,
                animationFillMode: "backwards",
              }}
            >
              <ProductCard
                product={product}
                onOpen={() => setSelected(product)}
                onUpdate={updateProduct}
                onDelete={deleteProduct}
                onAdjust={adjustStock}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border bg-card/50 p-3 sm:p-4">
          <ProductTable
            products={filteredProducts}
            onSelect={setSelected}
            onAdjust={adjustStock}
            onDelete={deleteProduct}
          />
        </div>
      )}

      <ProductSheet
        product={selected}
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
        onUpdate={updateProduct}
        onDelete={deleteProduct}
        onAdjust={adjustStock}
        onDuplicate={duplicateProduct}
      />
    </>
  );
}
