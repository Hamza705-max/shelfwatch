"use client";

import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, PackageX, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StockAdjuster } from "@/components/products/stock-adjuster";
import { ProductSheet } from "@/components/products/product-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useProducts } from "@/hooks/use-products";
import { predictRestock } from "@/lib/predictions";
import { formatCurrency } from "@/lib/utils";
import { PLACEHOLDER_IMAGES } from "@/lib/constants";
import type { Product } from "@/types";
import { useState } from "react";

export default function AlertsPage() {
  const {
    loaded,
    lowStockProducts,
    outOfStockProducts,
    adjustStock,
    updateProduct,
    deleteProduct,
    duplicateProduct,
  } = useProducts();
  const [selected, setSelected] = useState<Product | null>(null);

  if (!loaded) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48 skeleton-shimmer" />
        <Skeleton className="h-40 w-full rounded-2xl skeleton-shimmer" />
      </div>
    );
  }

  const totalAlerts = lowStockProducts.length + outOfStockProducts.length;

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Alerts"
        description="Items that need your attention — restock before you run out."
      />

      {totalAlerts === 0 ? (
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardContent className="flex flex-col items-center py-12 text-center sm:py-16">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h3 className="text-lg font-semibold">All stock levels healthy</h3>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              No low-stock or out-of-stock items right now.
            </p>
            <Button asChild className="mt-6">
              <Link href="/products">View products</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {outOfStockProducts.length > 0 && (
            <AlertSection
              title="Out of stock"
              icon={PackageX}
              variant="destructive"
              products={outOfStockProducts}
              onSelect={setSelected}
              onAdjust={adjustStock}
            />
          )}
          {lowStockProducts.filter((p) => p.quantity > 0).length > 0 && (
            <AlertSection
              title="Low stock"
              icon={AlertTriangle}
              variant="warning"
              products={lowStockProducts.filter((p) => p.quantity > 0)}
              onSelect={setSelected}
              onAdjust={adjustStock}
            />
          )}
        </>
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
    </div>
  );
}

function AlertSection({
  title,
  icon: Icon,
  variant,
  products,
  onSelect,
  onAdjust,
}: {
  title: string;
  icon: typeof AlertTriangle;
  variant: "destructive" | "warning";
  products: Product[];
  onSelect: (p: Product) => void;
  onAdjust: (id: string, delta: number) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-3 pb-3">
        <div
          className={
            variant === "destructive"
              ? "flex h-9 w-9 items-center justify-center rounded-xl bg-destructive/10 text-destructive"
              : "flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600"
          }
        >
          <Icon className="h-4 w-4" />
        </div>
        <CardTitle className="text-base">
          {title}{" "}
          <Badge variant={variant === "destructive" ? "destructive" : "warning"}>
            {products.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {products.map((product) => {
          const prediction = predictRestock(product);
          return (
            <div
              key={product.id}
              className="flex flex-col gap-3 rounded-xl border bg-muted/20 p-3 sm:flex-row sm:items-center sm:gap-4"
            >
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                onClick={() => onSelect(product)}
              >
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                  <Image
                    src={product.image || PLACEHOLDER_IMAGES.Other}
                    alt=""
                    fill
                    className="object-cover"
                    unoptimized
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate">{product.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {product.category} · {formatCurrency(product.price)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-1">
                    {prediction.message}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground hidden sm:block" />
              </button>
              <StockAdjuster
                quantity={product.quantity}
                onAdjust={(d) => onAdjust(product.id, d)}
                className="justify-center sm:justify-end"
              />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
