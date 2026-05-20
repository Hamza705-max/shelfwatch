"use client";

import Image from "next/image";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  onUpdate: (id: string, data: ProductInput) => void;
  onDelete: (id: string) => void;
}

export function ProductCard({ product, onUpdate, onDelete }: ProductCardProps) {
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
      <Card className="group overflow-hidden border-border/50 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5">
        <div className="relative aspect-[5/4] overflow-hidden bg-muted">
          <Image
            src={product.image || PLACEHOLDER_IMAGES.Other}
            alt={product.name}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-110"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            unoptimized
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          {low && (
            <Badge
              variant="destructive"
              className="absolute left-3 top-3 shadow-lg"
            >
              Low stock
            </Badge>
          )}
          <div className="absolute bottom-3 left-3 right-3">
            <Badge
              variant="secondary"
              className="mb-2 bg-white/20 text-white backdrop-blur-sm border-0"
            >
              {product.category}
            </Badge>
            <h3 className="font-semibold text-white drop-shadow-sm line-clamp-1">
              {product.name}
            </h3>
          </div>
          <div className="absolute right-3 top-3" ref={menuRef}>
            <Button
              variant="secondary"
              size="icon"
              className="h-8 w-8 rounded-lg bg-white/90 text-foreground shadow-md opacity-0 transition-opacity group-hover:opacity-100"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
            {menuOpen && (
              <div className="absolute right-0 top-10 z-10 min-w-[130px] rounded-xl border bg-popover p-1.5 shadow-xl animate-in zoom-in-95">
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
        </div>
        <CardContent className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xl font-bold text-primary">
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
              {prediction.daysRemaining}d left
            </Badge>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-muted-foreground">Stock level</span>
              <span className="font-semibold">{product.quantity} units</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  low ? "bg-amber-500" : "bg-primary"
                )}
                style={{ width: `${stockPercent}%` }}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {prediction.message}
          </p>
        </CardContent>
      </Card>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit product</DialogTitle>
            <DialogDescription>
              Update inventory for {product.name}
            </DialogDescription>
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
              Remove {product.name} from inventory. This cannot be undone.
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
