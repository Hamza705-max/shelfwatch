"use client";

import { Plus, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/layout/page-header";
import { CATEGORIES } from "@/types";
import { ProductForm } from "./product-form";
import { useState } from "react";
import type { ProductInput } from "@/types";

interface ProductsToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  categoryFilter: string;
  onCategoryChange: (value: string) => void;
  onAdd: (data: ProductInput) => void;
  productCount: number;
}

export function ProductsToolbar({
  search,
  onSearchChange,
  categoryFilter,
  onCategoryChange,
  onAdd,
  productCount,
}: ProductsToolbarProps) {
  const [addOpen, setAddOpen] = useState(false);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description={`${productCount} item${productCount !== 1 ? "s" : ""} in your inventory — search, filter, and manage stock.`}
      >
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="shrink-0">
              <Plus className="h-4 w-4" />
              Add product
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Add product</DialogTitle>
              <DialogDescription>
                Add a new item to your shop inventory.
              </DialogDescription>
            </DialogHeader>
            <ProductForm
              onSubmit={(data) => {
                onAdd(data);
                setAddOpen(false);
              }}
              onCancel={() => setAddOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </PageHeader>

      <div className="glass-panel flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or category..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="border-0 bg-transparent pl-10 shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="flex items-center gap-2 sm:border-l sm:pl-3">
          <SlidersHorizontal className="hidden h-4 w-4 text-muted-foreground sm:block" />
          <Select value={categoryFilter} onValueChange={onCategoryChange}>
            <SelectTrigger className="w-full border-0 bg-transparent shadow-none sm:w-[160px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
