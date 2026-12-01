"use client";

import { useMemo, useRef, useState } from "react";
import { CheckCircle2, Minus, PackageSearch, Plus, ScanLine, Search, ShoppingCart, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useInventory } from "@/context/inventory-context";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { ProductAvatar, useMoney } from "@/components/inventory/status";
import { BarcodeScannerDialog } from "@/components/inventory/barcode-scanner";
import { ConnectionError } from "@/components/inventory/connection-error";
import { ValidationError } from "@/lib/domain";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

interface Line {
  productId: string;
  quantity: number;
}

/** Quick checkout: build a basket by scanning or searching, then record it as one sale. */
export function SellView() {
  const { products, forecasts, status, recordBatch, openProductForm } = useInventory();
  const money = useMoney();
  const [query, setQuery] = useState("");
  const [basket, setBasket] = useState<Line[]>([]);
  const [scanOpen, setScanOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastSale, setLastSale] = useState<{ total: number; units: number } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)))
      .slice(0, 8);
  }, [products, query]);

  // Best sellers in stock, for one-tap adding.
  const quickPicks = useMemo(
    () =>
      products
        .filter((p) => p.quantity > 0)
        .sort((a, b) => (forecasts.get(b.id)?.demandRate ?? 0) - (forecasts.get(a.id)?.demandRate ?? 0))
        .slice(0, 8),
    [products, forecasts]
  );

  const add = (p: Product, qty = 1) => {
    setLastSale(null);
    setBasket((b) => {
      const existing = b.find((l) => l.productId === p.id);
      if (existing) return b.map((l) => (l.productId === p.id ? { ...l, quantity: l.quantity + qty } : l));
      return [...b, { productId: p.id, quantity: qty }];
    });
    if (p.quantity <= 0) toast.warning(`${p.name} shows 0 in stock. Check the count before selling.`);
  };

  const setQty = (id: string, qty: number) =>
    setBasket((b) => (qty <= 0 ? b.filter((l) => l.productId !== id) : b.map((l) => (l.productId === id ? { ...l, quantity: qty } : l))));

  /** A scanned or typed barcode: exact code match adds it. */
  const addByCode = (raw: string): boolean => {
    const code = raw.trim().toUpperCase();
    const p = products.find((x) => x.sku.toUpperCase() === code);
    if (p) {
      add(p);
      setQuery("");
      return true;
    }
    return false;
  };

  const unknownCode = (code: string) =>
    toast.error(`No product with barcode ${code}`, {
      action: { label: "Add it", onClick: () => openProductForm(undefined, { sku: code.toUpperCase() }) },
    });

  const lines = basket
    .map((l) => ({ ...l, product: byId.get(l.productId) }))
    .filter((l): l is Line & { product: Product } => !!l.product);
  const total = lines.reduce((s, l) => s + l.quantity * l.product.sellingPrice, 0);
  const units = lines.reduce((s, l) => s + l.quantity, 0);
  const shortfall = lines.find((l) => l.quantity > l.product.quantity);

  const complete = async () => {
    if (!lines.length || shortfall) return;
    setBusy(true);
    try {
      const change = await recordBatch({ type: "sale", items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })) });
      setBasket([]);
      setLastSale({ total: change.total, units: change.units });
      toast.success(`Sale recorded: ${money(change.total)} · ${change.units} item${change.units === 1 ? "" : "s"}`);
      searchRef.current?.focus();
    } catch (e) {
      if (e instanceof ValidationError) toast.error(Object.values(e.fields)[0]);
    } finally {
      setBusy(false);
    }
  };

  if (status === "error") return <ConnectionError />;

  return (
    <>
      <PageHeader title="Sell" description="Scan or search products, then complete the sale. Stock updates straight away." />

      <div className="grid gap-4 pb-24 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-0">
        {/* Find products */}
        <div className="min-w-0 space-y-4">
          <Card className="p-3">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const q = query.trim();
                if (!q) return;
                // Handheld scanners type the code and press Enter.
                if (addByCode(q)) return;
                if (results.length === 1) {
                  add(results[0]);
                  setQuery("");
                } else if (/^\d{6,14}$/.test(q)) unknownCode(q);
              }}
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name or scan barcode…"
                  aria-label="Search products or scan a barcode"
                  autoFocus
                  autoComplete="off"
                  className="h-11 w-full rounded-md border border-input bg-card pl-9 pr-9 text-[15px] shadow-card placeholder:text-subtle-foreground focus:border-ring focus:outline-none focus:ring-3 focus:ring-ring/15"
                />
                {query && (
                  <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground" aria-label="Clear search">
                    <X className="size-4" />
                  </button>
                )}
              </div>
              <Button type="button" size="lg" variant="outline" className="h-11" onClick={() => setScanOpen(true)} aria-label="Scan barcode with camera">
                <ScanLine /> <span className="hidden sm:inline">Scan</span>
              </Button>
            </form>

            {query.trim() && (
              <ul className="mt-2 divide-y rounded-md border">
                {results.length === 0 ? (
                  <li className="px-3 py-4 text-center text-[13px] text-muted-foreground">No products match “{query.trim()}”</li>
                ) : (
                  results.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => {
                          add(p);
                          setQuery("");
                          searchRef.current?.focus();
                        }}
                        className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
                      >
                        <ProductAvatar product={p} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-medium">{p.name}</span>
                          <span className="block font-mono text-[11px] text-muted-foreground">{p.sku} · {p.quantity} in stock</span>
                        </span>
                        <span className="tabular text-[13.5px] font-semibold">{money(p.sellingPrice)}</span>
                        <Plus className="size-4 text-primary" />
                      </button>
                    </li>
                  ))
                )}
              </ul>
            )}
          </Card>

          <div>
            <h2 className="mb-2 text-[13px] font-semibold text-muted-foreground">Best sellers · tap to add</h2>
            {status === "loading" ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
            ) : quickPicks.length === 0 ? (
              <Card>
                <EmptyState
                  compact
                  icon={PackageSearch}
                  title="No products in stock yet"
                  description="Add products first, then sell them here."
                  action={<Button size="sm" onClick={() => openProductForm()}><Plus /> Add product</Button>}
                />
              </Card>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {quickPicks.map((p) => {
                  const inBasket = basket.find((l) => l.productId === p.id)?.quantity ?? 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => add(p)}
                      className={cn(
                        "relative flex flex-col items-start gap-2 rounded-lg border bg-card p-3 text-left shadow-card transition-colors hover:border-primary/40 active:bg-primary-soft",
                        inBasket > 0 && "border-primary/50 bg-primary-soft/40"
                      )}
                    >
                      <ProductAvatar product={p} />
                      <span className="line-clamp-2 text-[13px] font-medium leading-snug">{p.name}</span>
                      <span className="tabular text-[13px] text-muted-foreground">{money(p.sellingPrice)}</span>
                      {inBasket > 0 && (
                        <span className="tabular absolute right-2 top-2 rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                          {inBasket}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Basket */}
        <Card className="flex flex-col self-start lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <ShoppingCart className="size-4 text-muted-foreground" /> Sale
            </h2>
            {lines.length > 0 && (
              <button type="button" onClick={() => setBasket([])} className="text-xs text-muted-foreground hover:text-critical">
                Clear
              </button>
            )}
          </div>

          {lines.length === 0 ? (
            lastSale ? (
              <div className="flex flex-col items-center px-4 py-8 text-center">
                <CheckCircle2 className="size-8 text-success" />
                <p className="mt-2 text-sm font-medium">Sale recorded</p>
                <p className="tabular mt-0.5 text-[13px] text-muted-foreground">
                  {money(lastSale.total)} · {lastSale.units} item{lastSale.units === 1 ? "" : "s"}
                </p>
                <p className="mt-3 text-xs text-muted-foreground">Scan or tap a product to start the next sale.</p>
              </div>
            ) : (
              <p className="px-4 py-10 text-center text-[13px] text-muted-foreground">Scan or tap products to add them here.</p>
            )
          ) : (
            <ul className="max-h-[50dvh] divide-y overflow-y-auto">
              {lines.map((l) => {
                const over = l.quantity > l.product.quantity;
                return (
                  <li key={l.productId} className="px-4 py-3">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium">{l.product.name}</p>
                        <p className={cn("tabular text-xs", over ? "text-critical" : "text-muted-foreground")}>
                          {money(l.product.sellingPrice)} each · {over ? `only ${l.product.quantity} in stock` : `${l.product.quantity} in stock`}
                        </p>
                      </div>
                      <span className="tabular text-[13.5px] font-semibold">{money(l.quantity * l.product.sellingPrice)}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5">
                      <Button type="button" size="icon-sm" variant="outline" onClick={() => setQty(l.productId, l.quantity - 1)} aria-label={`One less ${l.product.name}`}>
                        <Minus />
                      </Button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        value={l.quantity}
                        onChange={(e) => setQty(l.productId, Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
                        className="tabular h-8 w-14 rounded-md border border-input bg-card text-center text-sm"
                        aria-label={`Quantity of ${l.product.name}`}
                      />
                      <Button type="button" size="icon-sm" variant="outline" onClick={() => setQty(l.productId, l.quantity + 1)} aria-label={`One more ${l.product.name}`}>
                        <Plus />
                      </Button>
                      <Button type="button" size="icon-sm" variant="ghost" className="ml-auto" onClick={() => setQty(l.productId, 0)} aria-label={`Remove ${l.product.name}`}>
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Desktop total */}
          <div className="hidden border-t px-4 py-3 lg:block">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] text-muted-foreground">{units} item{units === 1 ? "" : "s"}</span>
              <span className="tabular text-2xl font-semibold tracking-tight">{money(total)}</span>
            </div>
            <Button className="mt-3 w-full" size="lg" onClick={complete} loading={busy} disabled={!lines.length || !!shortfall}>
              Complete sale
            </Button>
            {shortfall && <p className="mt-2 text-xs text-critical">Reduce {shortfall.product.name}: not enough in stock.</p>}
          </div>
        </Card>
      </div>

      {/* Mobile: total + complete button above the bottom navigation */}
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t bg-card/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">{units} item{units === 1 ? "" : "s"}{shortfall ? " · not enough stock" : ""}</p>
            <p className="tabular text-lg font-semibold leading-tight">{money(total)}</p>
          </div>
          <Button size="lg" onClick={complete} loading={busy} disabled={!lines.length || !!shortfall}>
            Complete sale
          </Button>
        </div>
      </div>

      <BarcodeScannerDialog
        open={scanOpen}
        onOpenChange={setScanOpen}
        title="Scan to sell"
        description="Point the camera at the barcode. It's added to the sale automatically."
        onDetected={(code) => {
          if (!addByCode(code)) unknownCode(code);
        }}
      />
    </>
  );
}
