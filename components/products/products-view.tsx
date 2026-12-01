"use client";

import { ConnectionError } from "@/components/inventory/connection-error";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  MinusCircle,
  MoreHorizontal,
  PackagePlus,
  PackageSearch,
  ScanLine,
  Upload,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { BarcodeScannerDialog } from "@/components/inventory/barcode-scanner";
import { ImportDialog } from "./import-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { NativeSelect } from "@/components/ui/input";
import { EmptyState, Segmented, Skeleton } from "@/components/ui/primitives";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfidenceIndicator, ProductAvatar, StockStatusBadge, useMoney } from "@/components/inventory/status";
import { URGENCY_RANK, type ProductForecast, type StockStatus } from "@/lib/forecast";
import { cn, formatDays } from "@/lib/utils";
import { CATEGORIES, type Product } from "@/types";

type SortKey = "name" | "sku" | "category" | "sellingPrice" | "costPrice" | "quantity" | "minStock" | "sales" | "days" | "urgency" | "updated";
type StatusFilter = "all" | StockStatus;
const PAGE_SIZE = 25;

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "urgency", label: "Restock urgency" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "days-asc", label: "Days remaining" },
  { value: "quantity-asc", label: "Stock: low to high" },
  { value: "quantity-desc", label: "Stock: high to low" },
  { value: "sales-desc", label: "Best sellers" },
  { value: "sellingPrice-desc", label: "Price: high to low" },
  { value: "updated-desc", label: "Recently updated" },
];

function parseSort(v: string | null): { key: SortKey; dir: "asc" | "desc" } {
  if (!v || v === "urgency") return { key: "urgency", dir: "asc" };
  if (v === "stock-desc") return { key: "quantity", dir: "desc" };
  const [key, dir] = v.split("-") as [SortKey, "asc" | "desc"];
  return { key, dir: dir === "desc" ? "desc" : "asc" };
}

function compare(a: Product, b: Product, fa: ProductForecast, fb: ProductForecast, key: SortKey): number {
  switch (key) {
    case "name": return a.name.localeCompare(b.name);
    case "sku": return a.sku.localeCompare(b.sku);
    case "category": return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
    case "sellingPrice": return a.sellingPrice - b.sellingPrice;
    case "costPrice": return a.costPrice - b.costPrice;
    case "quantity": return a.quantity - b.quantity;
    case "minStock": return a.minStock - b.minStock;
    case "sales": return fa.demandRate - fb.demandRate;
    case "days": return (fa.daysRemaining ?? Infinity) - (fb.daysRemaining ?? Infinity);
    case "updated": return a.updatedAt.localeCompare(b.updatedAt);
    case "urgency":
      return URGENCY_RANK[fa.urgency] - URGENCY_RANK[fb.urgency] || (fa.daysRemaining ?? Infinity) - (fb.daysRemaining ?? Infinity);
  }
}

export function ProductsView() {
  const { products, forecasts, status, openProductForm, openStockAction, viewProduct, deleteProducts, exportCsv, loadDemoData } = useInventory();
  const money = useMoney();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [query, setQuery] = useState(params.get("q") ?? "");
  const category = params.get("category") ?? "all";
  const statusFilter = (params.get("status") ?? "all") as StatusFilter;
  const sortParam = params.get("sort") ?? "urgency";
  const sort = parseSort(sortParam);
  const [pageState, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // Keep the search box in sync when the URL changes (e.g. from global search).
  const qParam = params.get("q") ?? "";
  const [lastQ, setLastQ] = useState(qParam);
  if (qParam !== lastQ) {
    setLastQ(qParam);
    if (qParam !== query.trim()) setQuery(qParam);
  }

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null || value === "" || value === "all") next.delete(key);
    else next.set(key, value);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
    setPage(0);
  };

  // Debounce search into the URL.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== query.trim()) setParam("q", query.trim());
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const searched = useMemo(() => {
    const q = (params.get("q") ?? "").toLowerCase();
    return products.filter(
      (p) =>
        (category === "all" || p.category === category) &&
        (!q || [p.name, p.sku, p.supplier, p.category].some((v) => v.toLowerCase().includes(q)))
    );
  }, [products, params, category]);

  const counts = useMemo(() => {
    const c = { all: searched.length, in_stock: 0, low: 0, out: 0 };
    for (const p of searched) c[forecasts.get(p.id)?.stockStatus ?? "in_stock"]++;
    return c;
  }, [searched, forecasts]);

  const rows = useMemo(() => {
    const list = searched.filter((p) => statusFilter === "all" || forecasts.get(p.id)?.stockStatus === statusFilter);
    const dir = sort.dir === "desc" ? -1 : 1;
    return list.sort((a, b) => dir * compare(a, b, forecasts.get(a.id)!, forecasts.get(b.id)!, sort.key) || a.name.localeCompare(b.name));
  }, [searched, statusFilter, sort.key, sort.dir, forecasts]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pageState, pages - 1);
  const pageRows = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  // Only rows that are still visible count as selected.
  const selectedIds = useMemo(() => rows.filter((r) => selected.has(r.id)).map((r) => r.id), [rows, selected]);

  const allOnPage = pageRows.length > 0 && pageRows.every((p) => selected.has(p.id));
  const toggleAll = () =>
    setSelected((s) => {
      const next = new Set(s);
      if (allOnPage) pageRows.forEach((p) => next.delete(p.id));
      else pageRows.forEach((p) => next.add(p.id));
      return next;
    });
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const headerSort = (key: SortKey) => {
    const nextDir = sort.key === key && sort.dir === "asc" ? "desc" : "asc";
    setParam("sort", key === "urgency" ? "urgency" : `${key}-${nextDir}`);
  };

  const filtersActive = !!params.get("q") || category !== "all" || statusFilter !== "all";
  const clearFilters = () => {
    setQuery("");
    router.replace(pathname, { scroll: false });
  };

  return (
    <>
      <PageHeader
        title="Products"
        description={status === "ready" ? `${products.length} product${products.length === 1 ? "" : "s"} in this store` : "Manage your inventory"}
        actions={
          <>
            <Button variant="outline" onClick={() => exportCsv()} disabled={products.length === 0}>
              <Download /> Export
            </Button>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload /> Import
            </Button>
            <Button variant="outline" onClick={() => setScanOpen(true)}>
              <ScanLine /> Scan
            </Button>
            <Button onClick={() => openProductForm()}>
              <Plus /> Add product
            </Button>
          </>
        }
      />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <BarcodeScannerDialog
        open={scanOpen}
        onOpenChange={setScanOpen}
        title="Scan a product"
        description="Scan a barcode to open that product, or to add it if it's new."
        onDetected={(raw) => {
          const code = raw.trim().toUpperCase();
          const existing = products.find((p) => p.sku.toUpperCase() === code);
          if (existing) viewProduct(existing.id);
          else openProductForm(undefined, { sku: code });
        }}
      />

      {status === "error" ? (
        <ConnectionError />
      ) : (
        <Card className="overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b p-3 lg:flex-row lg:items-center">
            <div className="relative lg:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, SKU, supplier"
                aria-label="Search products"
                className="h-8 w-full rounded-md border border-input bg-card pl-8 pr-3 text-[13px] shadow-card placeholder:text-subtle-foreground focus:border-ring focus:outline-none focus:ring-3 focus:ring-ring/15"
              />
            </div>
            <div className="scrollbar-none -mx-3 overflow-x-auto px-3 lg:mx-0 lg:px-0">
              <Segmented
                size="sm"
                label="Filter by stock status"
                value={statusFilter}
                onChange={(v) => setParam("status", v)}
                options={[
                  { value: "all", label: "All", count: counts.all },
                  { value: "in_stock", label: "In stock", count: counts.in_stock },
                  { value: "low", label: "Low", count: counts.low },
                  { value: "out", label: "Out", count: counts.out },
                ]}
              />
            </div>
            <div className="flex gap-2 lg:ml-auto">
              <NativeSelect aria-label="Category" value={category} onChange={(e) => setParam("category", e.target.value)} className="h-8 text-[13px] lg:w-40">
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </NativeSelect>
              <NativeSelect
                aria-label="Sort by"
                value={SORT_OPTIONS.some((o) => o.value === sortParam) ? sortParam : ""}
                onChange={(e) => setParam("sort", e.target.value)}
                className="h-8 text-[13px] lg:w-44"
              >
                {!SORT_OPTIONS.some((o) => o.value === sortParam) && <option value="">Custom sort</option>}
                {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </NativeSelect>
            </div>
          </div>

          {/* Bulk actions */}
          {selectedIds.length > 0 && (
            <div className="anim-fade flex flex-wrap items-center gap-2 border-b bg-primary-soft/60 px-3 py-2 text-[13px]">
              <span className="font-medium">{selectedIds.length} selected</span>
              <Button size="xs" variant="outline" onClick={() => exportCsv(selectedIds)}><Download /> Export</Button>
              <Button size="xs" variant="destructive-outline" onClick={() => setConfirmIds(selectedIds)}><Trash2 /> Delete</Button>
              <Button size="xs" variant="ghost" onClick={() => setSelected(new Set())} className="ml-auto"><X /> Clear</Button>
            </div>
          )}

          {status === "loading" ? (
            <div className="space-y-2 p-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No products yet"
              description="Add your first product to start tracking stock and predicting restocks."
              action={
                <>
                  <Button onClick={() => openProductForm()}><Plus /> Add product</Button>
                  <Button variant="outline" onClick={() => setImportOpen(true)}><Upload /> Import from a spreadsheet</Button>
                  <Button variant="outline" onClick={() => loadDemoData().catch(() => {})}>Load demo data</Button>
                </>
              }
            />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No products match these filters"
              description="Try a different search or clear the filters."
              action={filtersActive && <Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[880px] text-[13px]">
                  <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                    <tr className="border-b">
                      <th className="w-10 py-2 pl-4 pr-1">
                        <input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select all on this page" className="size-3.5 align-middle" />
                      </th>
                      <Th k="name" sort={sort} onSort={headerSort}>Product</Th>
                      <Th k="sku" sort={sort} onSort={headerSort}>Code</Th>
                      <Th k="category" sort={sort} onSort={headerSort} className="hidden 2xl:table-cell">Category</Th>
                      <Th k="sellingPrice" align="right" sort={sort} onSort={headerSort}>Price</Th>
                      <Th k="costPrice" align="right" sort={sort} onSort={headerSort}>Cost</Th>
                      <Th k="quantity" align="right" sort={sort} onSort={headerSort}>Stock</Th>
                      <Th k="minStock" align="right" sort={sort} onSort={headerSort} className="hidden 2xl:table-cell">Min</Th>
                      <Th k="sales" align="right" sort={sort} onSort={headerSort}>Avg / day</Th>
                      <Th k="days" align="right" sort={sort} onSort={headerSort}>Days left</Th>
                      <Th k="urgency" sort={sort} onSort={headerSort}>Status</Th>
                      <th className="w-12 px-3 py-2"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {pageRows.map((p) => {
                      const f = forecasts.get(p.id)!;
                      const isSel = selected.has(p.id);
                      return (
                        <tr key={p.id} className={cn("group transition-colors hover:bg-muted/40", isSel && "bg-primary-soft/40 hover:bg-primary-soft/60")}>
                          <td className="py-2 pl-4 pr-1">
                            <input type="checkbox" checked={isSel} onChange={() => toggle(p.id)} aria-label={`Select ${p.name}`} className="size-3.5 align-middle" />
                          </td>
                          <td className="max-w-64 px-3 py-2">
                            <button onClick={() => viewProduct(p.id)} className="flex min-w-0 items-center gap-2.5 text-left">
                              <ProductAvatar product={p} size="sm" />
                              <span className="min-w-0">
                                <span className="block truncate font-medium group-hover:underline group-hover:underline-offset-2">{p.name}</span>
                                <span className="block truncate text-[11.5px] text-muted-foreground 2xl:hidden">{p.category} · min {p.minStock}</span>
                              </span>
                            </button>
                          </td>
                          <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{p.sku}</td>
                          <td className="hidden px-3 py-2 text-muted-foreground 2xl:table-cell">{p.category}</td>
                          <td className="tabular px-3 py-2 text-right">{money(p.sellingPrice)}</td>
                          <td className="tabular px-3 py-2 text-right text-muted-foreground">{money(p.costPrice)}</td>
                          <td className="px-3 py-2 text-right">
                            <button
                              onClick={() => openStockAction(p.id, "restock", f.recommendedOrderQty || undefined)}
                              className={cn(
                                "tabular rounded px-1.5 py-0.5 font-semibold transition-colors hover:bg-muted",
                                f.stockStatus === "out" && "text-critical",
                                f.stockStatus === "low" && "text-warning"
                              )}
                              title="Update stock"
                            >
                              {p.quantity}
                            </button>
                          </td>
                          <td className="tabular hidden px-3 py-2 text-right text-muted-foreground 2xl:table-cell">{p.minStock}</td>
                          <td className="tabular px-3 py-2 text-right text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                              {f.demandRate > 0 ? f.demandRate : "—"}
                              <ConfidenceIndicator forecast={f} compact />
                            </span>
                          </td>
                          <td className="tabular px-3 py-2 text-right font-medium">{formatDays(f.daysRemaining)}</td>
                          <td className="px-3 py-2"><StockStatusBadge status={f.stockStatus} /></td>
                          <td className="px-3 py-2 text-right"><RowMenu p={p} onDelete={() => setConfirmIds([p.id])} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="divide-y md:hidden">
                {pageRows.map((p) => {
                  const f = forecasts.get(p.id)!;
                  return (
                    <li key={p.id} className="flex items-center gap-3 px-3 py-3">
                      <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Select ${p.name}`} className="size-4" />
                      <button onClick={() => viewProduct(p.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <ProductAvatar product={p} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium">{p.name}</span>
                          <span className="tabular mt-0.5 block truncate text-xs text-muted-foreground">
                            {money(p.sellingPrice)} · {f.demandRate > 0 ? `${f.demandRate}/day · ` : ""}{formatDays(f.daysRemaining)}
                          </span>
                        </span>
                        <span className="text-right">
                          <span className={cn("tabular block text-sm font-semibold", f.stockStatus === "out" && "text-critical", f.stockStatus === "low" && "text-warning")}>{p.quantity}</span>
                          <span className="block text-[11px] text-muted-foreground">in stock</span>
                        </span>
                      </button>
                      <RowMenu p={p} onDelete={() => setConfirmIds([p.id])} />
                    </li>
                  );
                })}
              </ul>

              {/* Footer / pagination */}
              <div className="flex items-center justify-between gap-3 border-t px-4 py-2.5 text-xs text-muted-foreground">
                <span className="tabular">
                  {page * PAGE_SIZE + 1}–{Math.min(rows.length, (page + 1) * PAGE_SIZE)} of {rows.length}
                </span>
                {pages > 1 && (
                  <div className="flex items-center gap-1">
                    <Button size="icon-xs" variant="outline" onClick={() => setPage(page - 1)} disabled={page === 0} aria-label="Previous page"><ChevronLeft /></Button>
                    <span className="tabular px-2">Page {page + 1} of {pages}</span>
                    <Button size="icon-xs" variant="outline" onClick={() => setPage(page + 1)} disabled={page >= pages - 1} aria-label="Next page"><ChevronRight /></Button>
                  </div>
                )}
              </div>
            </>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={!!confirmIds}
        onOpenChange={(o) => !o && setConfirmIds(null)}
        title={confirmIds?.length === 1 ? `Delete ${products.find((p) => p.id === confirmIds[0])?.name ?? "product"}?` : `Delete ${confirmIds?.length} products?`}
        description="Deleting removes the product and its sales and stock history. This can't be undone."
        confirmLabel={confirmIds?.length === 1 ? "Delete product" : `Delete ${confirmIds?.length} products`}
        onConfirm={async () => {
          if (!confirmIds) return;
          await deleteProducts(confirmIds);
          setSelected(new Set());
        }}
      />
    </>
  );
}

function Th({
  k,
  children,
  align = "left",
  className,
  sort,
  onSort,
}: {
  k?: SortKey;
  children: React.ReactNode;
  align?: "left" | "right";
  className?: string;
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (k: SortKey) => void;
}) {
  return (
    <th
      scope="col"
      aria-sort={k && sort.key === k ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
      className={cn("whitespace-nowrap px-3 py-2 font-medium", align === "right" && "text-right", className)}
    >
      {k ? (
        <button
          onClick={() => onSort(k)}
          className={cn("inline-flex items-center gap-1 rounded hover:text-foreground", sort.key === k && "text-foreground", align === "right" && "flex-row-reverse")}
        >
          {children}
          {sort.key === k && k !== "urgency" && (sort.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

function RowMenu({ p, onDelete }: { p: Product; onDelete: () => void }) {
  const { viewProduct, openProductForm, openStockAction, forecasts } = useInventory();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-xs" aria-label={`Actions for ${p.name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => viewProduct(p.id)}><Eye /> View details</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openProductForm(p.id)}><Pencil /> Edit product</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => openStockAction(p.id, "restock", forecasts.get(p.id)?.recommendedOrderQty || undefined)}><PackagePlus /> Receive stock</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openStockAction(p.id, "sale")} disabled={p.quantity <= 0}><ShoppingCart /> Record sale</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openStockAction(p.id, "adjustment")}><MinusCircle /> Adjust stock</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={onDelete}><Trash2 /> Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
