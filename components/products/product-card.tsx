"use client";

import Image from "next/image";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StockAdjuster } from "@/components/products/stock-adjuster";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isLowStock, predictRestock } from "@/lib/predictions";
import { cn, formatCurrency } from "@/lib/utils";
import { PLACEHOLDER_IMAGES } from "@/lib/constants";
import type { Product } from "@/types";
import { ProductForm } from "./product-form";
import { useState, useRef, useEffect } from "react";
import type { ProductInput } from "@/types";

interface ProductCardProps {
  product: Product;
  onOpen: () => void;
  onUpdate: (id: string, data: ProductInput) => void;
  onDelete: (id: string) => void;
  onAdjust: (id: string, delta: number) => void;
}

export function ProductCard({
  product,
  onOpen,
  onUpdate,
  onDelete,
  onAdjust,
}: ProductCardProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const low = isLowStock(product);
  const prediction = predictRestock(product);
  const stockPercent = Math.min(
    100,
    (product.quantity / Math.max(product.lowStockThreshold * 2, 1)) * 100
  );

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  return (
    <>
      <Card className="group relative overflow-hidden border-border/50 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5">
        <button
          type="button"
          className="relative block w-full aspect-[5/4] overflow-hidden bg-muted text-left"
          onClick={onOpen}
        >
          <Image
            src={product.image || PLACEHOLDER_IMAGES.Other}
            alt={product.name}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            unoptimized
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          {low && (
            <Badge variant="destructive" className="absolute left-3 top-3">
              Low stock
            </Badge>
          )}
          <div className="absolute bottom-3 left-3 right-12">
            <Badge
              variant="secondary"
              className="mb-1.5 bg-white/20 text-white border-0 text-[10px]"
            >
              {product.category}
            </Badge>
            <h3 className="font-semibold text-white line-clamp-2 text-sm sm:text-base">
              {product.name}
            </h3>
          </div>
        </button>
        <div className="absolute right-3 top-3 z-10" ref={menuRef}>
          <Button
            variant="secondary"
            size="icon"
            className="h-9 w-9 rounded-lg bg-white/90 shadow-md"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
          {menuOpen && (
            <div className="absolute right-0 top-11 z-20 min-w-[130px] rounded-xl border bg-popover p-1.5 shadow-xl">
              <button
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                onClick={() => {
                  setMenuOpen(false);
                  onOpen();
                }}
              >
                View details
              </button>
              <button
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                onClick={() => {
                  setMenuOpen(false);
                  setEditOpen(true);
                }}
              >
                <Pencil className="h-3.5 w-3.5" /> Edit
              </button>
              <button
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
                onClick={() => {
                  setMenuOpen(false);
                  setDeleteOpen(true);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          )}
        </div>

        <CardContent className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-lg font-bold text-primary">
              {formatCurrency(product.price)}
            </span>
            <Badge
              variant={
                prediction.urgency === "critical"
                  ? "destructive"
                  : prediction.urgency === "warning"
                    ? "warning"
                    : "success"
              }
            >
              {prediction.daysRemaining}d
            </Badge>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                low ? "bg-amber-500" : "bg-primary"
              )}
              style={{ width: `${stockPercent}%` }}
            />
          </div>
          <StockAdjuster
            size="sm"
            quantity={product.quantity}
            onAdjust={(d) => onAdjust(product.id, d)}
            className="justify-center"
          />
        </CardContent>
      </Card>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit product</DialogTitle>
          </DialogHeader>
          <ProductForm
            product={product}
            onSubmit={(data) => {
              onUpdate(product.id, data);
              setEditOpen(false);
            }}
            onCancel={() => setEditOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete product?</DialogTitle>
            <DialogDescription>
              Remove {product.name} from inventory.
            </DialogDescription>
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
