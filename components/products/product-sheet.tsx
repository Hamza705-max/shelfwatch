"use client";

import Image from "next/image";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StockAdjuster } from "@/components/products/stock-adjuster";
import { ProductForm } from "@/components/products/product-form";
import { predictRestock, isLowStock } from "@/lib/predictions";
import { formatCurrency } from "@/lib/utils";
import { PLACEHOLDER_IMAGES } from "@/lib/constants";
import type { Product, ProductInput } from "@/types";
import { useState } from "react";

interface ProductSheetProps {
  product: Product | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: (id: string, data: ProductInput) => void;
  onDelete: (id: string) => void;
  onAdjust: (id: string, delta: number) => void;
  onDuplicate: (id: string) => void;
}

export function ProductSheet({
  product,
  open,
  onOpenChange,
  onUpdate,
  onDelete,
  onAdjust,
  onDuplicate,
}: ProductSheetProps) {
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!product) return null;

  const prediction = predictRestock(product);
  const low = isLowStock(product);
  const lineValue = product.quantity * product.price;

  return (
    <>
      <Dialog open={open && !editing} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92vh] overflow-y-auto p-0 sm:max-w-lg">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted sm:aspect-[2/1]">
            <Image
              src={product.image || PLACEHOLDER_IMAGES.Other}
              alt={product.name}
              fill
              className="object-cover"
              unoptimized
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="bg-white/20 text-white border-0">
                  {product.category}
                </Badge>
                {low && <Badge variant="destructive">Low stock</Badge>}
              </div>
              <DialogHeader className="mt-2 space-y-1 text-left">
                <DialogTitle className="text-xl text-white">
                  {product.name}
                </DialogTitle>
                <DialogDescription className="text-white/80">
                  {formatCurrency(product.price)} per unit
                </DialogDescription>
              </DialogHeader>
            </div>
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-col items-center gap-3 rounded-2xl border bg-muted/30 p-4 sm:flex-row sm:justify-between">
              <div className="text-center sm:text-left">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Quick adjust
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Tap +/- to update shelf count
                </p>
              </div>
              <StockAdjuster
                quantity={product.quantity}
                onAdjust={(d) => onAdjust(product.id, d)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label="Line value" value={formatCurrency(lineValue)} />
              <Stat label="Days left" value={`${prediction.daysRemaining}d`} />
              <Stat
                label="Daily sales"
                value={product.averageDailySales.toFixed(1)}
                className="col-span-2 sm:col-span-1"
              />
            </div>

            <p className="rounded-xl bg-primary/5 px-4 py-3 text-sm text-muted-foreground">
              {prediction.message}
            </p>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 min-w-[120px]"
                onClick={() => setEditing(true)}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 min-w-[120px]"
                onClick={() => {
                  onDuplicate(product.id);
                  onOpenChange(false);
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                Duplicate
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="flex-1 min-w-[120px]"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit {product.name}</DialogTitle>
          </DialogHeader>
          <ProductForm
            product={product}
            onSubmit={(data) => {
              onUpdate(product.id, data);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete {product.name}?</DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                onDelete(product.id);
                setDeleteOpen(false);
                onOpenChange(false);
              }}
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Stat({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border bg-card p-3 ${className ?? ""}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
    </div>
  );
}
