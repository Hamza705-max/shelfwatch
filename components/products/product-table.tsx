"use client";

import Image from "next/image";
import { MoreHorizontal, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StockAdjuster } from "@/components/products/stock-adjuster";
import { isLowStock, predictRestock } from "@/lib/predictions";
import { formatCurrency } from "@/lib/utils";
import { PLACEHOLDER_IMAGES } from "@/lib/constants";
import type { Product } from "@/types";

interface ProductTableProps {
  products: Product[];
  onSelect: (product: Product) => void;
  onAdjust: (id: string, delta: number) => void;
  onDelete: (id: string) => void;
}

export function ProductTable({
  products,
  onSelect,
  onAdjust,
  onDelete,
}: ProductTableProps) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="border-b text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <th className="pb-3 pr-4">Product</th>
            <th className="pb-3 pr-4 hidden md:table-cell">Category</th>
            <th className="pb-3 pr-4">Stock</th>
            <th className="pb-3 pr-4 hidden sm:table-cell">Price</th>
            <th className="pb-3 pr-4 hidden lg:table-cell">Forecast</th>
            <th className="pb-3 w-10" />
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const low = isLowStock(product);
            const days = predictRestock(product).daysRemaining;
            return (
              <tr
                key={product.id}
                className="group border-b border-border/50 transition-colors hover:bg-muted/40"
              >
                <td className="py-3 pr-4">
                  <button
                    type="button"
                    className="flex items-center gap-3 text-left"
                    onClick={() => onSelect(product)}
                  >
                    <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg">
                      <Image
                        src={product.image || PLACEHOLDER_IMAGES.Other}
                        alt=""
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold truncate max-w-[140px] sm:max-w-[200px]">
                        {product.name}
                      </p>
                      {low && (
                        <Badge variant="warning" className="mt-1 text-[10px]">
                          Low
                        </Badge>
                      )}
                    </div>
                  </button>
                </td>
                <td className="py-3 pr-4 hidden md:table-cell text-muted-foreground">
                  {product.category}
                </td>
                <td className="py-3 pr-4">
                  <StockAdjuster
                    size="sm"
                    quantity={product.quantity}
                    onAdjust={(d) => onAdjust(product.id, d)}
                  />
                </td>
                <td className="py-3 pr-4 hidden sm:table-cell font-medium">
                  {formatCurrency(product.price)}
                </td>
                <td className="py-3 pr-4 hidden lg:table-cell">
                  <Badge variant="outline">{days}d</Badge>
                </td>
                <td className="py-3">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-9 w-9">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => onSelect(product)}>
                        <Pencil className="h-4 w-4" />
                        View / Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => onDelete(product.id)}
                      >
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
