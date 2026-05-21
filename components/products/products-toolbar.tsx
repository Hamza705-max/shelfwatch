"use client";

import {
  Plus,
  Search,
  LayoutGrid,
  List,
  ArrowUpDown,
} from "lucide-react";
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
import { FilterChips } from "@/components/products/filter-chips";
import { ProductForm } from "./product-form";
import { SORT_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { CATEGORIES, type SortOption, type StockFilter, type ViewMode } from "@/types";
import { useProducts } from "@/hooks/use-products";
import { useState, useMemo } from "react";

export function ProductsToolbar() {
  const {
    products,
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
    stats,
  } = useProducts();
  const [addOpen, setAddOpen] = useState(false);

  const filterCounts = useMemo(
    () => ({
      all: products.length,
      low: stats.lowStockCount,
      out: stats.outOfStockCount,
      healthy: stats.healthyCount,
    }),
    [products.length, stats]
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Products"
        description={`${products.length} SKUs · ${stats.totalUnits} total units in stock`}
      >
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="w-full sm:w-auto shrink-0">
              <Plus className="h-4 w-4" />
              Add product
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add product</DialogTitle>
              <DialogDescription>
                Add a new item to your shop inventory.
              </DialogDescription>
            </DialogHeader>
            <ProductForm
              onSubmit={(data) => {
                addProduct(data);
                setAddOpen(false);
              }}
              onCancel={() => setAddOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </PageHeader>

      <FilterChips
        value={stockFilter}
        onChange={setStockFilter}
        counts={filterCounts}
      />

      <div className="glass-panel flex flex-col gap-3 rounded-2xl p-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-0 bg-transparent pl-10 shadow-none focus-visible:ring-0 min-h-[44px]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:border-l lg:pl-3">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="min-h-[44px] flex-1 min-w-[120px] border-0 bg-muted/50 sm:flex-none sm:w-[150px]">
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
          <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
            <SelectTrigger className="min-h-[44px] flex-1 min-w-[120px] border-0 bg-muted/50 sm:flex-none sm:w-[170px]">
              <ArrowUpDown className="h-3.5 w-3.5 mr-1 shrink-0 opacity-50" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SORT_LABELS).map(([key, label]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex rounded-xl border bg-muted/50 p-1">
            <button
              type="button"
              aria-label="Grid view"
              className={cn(
                "flex h-9 w-10 items-center justify-center rounded-lg transition-colors",
                viewMode === "grid" && "bg-background shadow-sm"
              )}
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="List view"
              className={cn(
                "flex h-9 w-10 items-center justify-center rounded-lg transition-colors",
                viewMode === "list" && "bg-background shadow-sm"
              )}
              onClick={() => setViewMode("list")}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
