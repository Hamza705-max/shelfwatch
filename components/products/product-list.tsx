"use client";

import { PackageOpen } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { Product, ProductInput } from "@/types";
import { ProductCard } from "./product-card";

interface ProductListProps {
  products: Product[];
  loaded: boolean;
  onUpdate: (id: string, data: ProductInput) => void;
  onDelete: (id: string) => void;
}

export function ProductList({
  products,
  loaded,
  onUpdate,
  onDelete,
}: ProductListProps) {
  if (!loaded) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-[4/3] w-full rounded-xl" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-center animate-in fade-in">
        <PackageOpen className="mb-3 h-12 w-12 text-muted-foreground/50" />
        <h3 className="font-semibold">No products found</h3>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Try adjusting your search or add a new product to your inventory.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {products.map((product, i) => (
        <div
          key={product.id}
          className="animate-in fade-in slide-in-from-bottom-2 duration-300"
          style={{ animationDelay: `${i * 40}ms`, animationFillMode: "backwards" }}
        >
          <ProductCard
            product={product}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        </div>
      ))}
    </div>
  );
}
