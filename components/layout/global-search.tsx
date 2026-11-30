"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search, X } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { ProductAvatar, StockStatusBadge } from "@/components/inventory/status";
import { Kbd } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function GlobalSearch({ autoFocus, onClose, className }: { autoFocus?: boolean; onClose?: () => void; className?: string }) {
  const { products, forecasts, viewProduct } = useInventory();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  // "/" or Ctrl/Cmd+K focuses search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) =>
        [p.name, p.sku, p.category, p.supplier].some((v) => v.toLowerCase().includes(q))
      )
      .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)))
      .slice(0, 7);
  }, [products, query]);

  const choose = (id: string) => {
    viewProduct(id);
    setOpen(false);
    setQuery("");
    onClose?.();
  };

  const seeAll = () => {
    router.push(`/products?q=${encodeURIComponent(query.trim())}`);
    setOpen(false);
    onClose?.();
  };

  const show = open && query.trim().length > 0;

  return (
    <div ref={boxRef} className={cn("relative w-full", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
      <input
        ref={inputRef}
        autoFocus={autoFocus}
        type="search"
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label="Search products"
        placeholder="Search products, SKUs, suppliers…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, results.length));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && query.trim()) {
            e.preventDefault();
            if (active < results.length) choose(results[active].id);
            else seeAll();
          } else if (e.key === "Escape") {
            setOpen(false);
            (e.target as HTMLInputElement).blur();
            onClose?.();
          }
        }}
        className="h-9 w-full rounded-md border border-input bg-muted/50 pl-8.5 pr-12 text-sm transition-colors placeholder:text-subtle-foreground hover:border-border-strong focus:border-ring focus:bg-card focus:outline-none focus:ring-3 focus:ring-ring/15 [&::-webkit-search-cancel-button]:hidden"
      />
      <div className="absolute right-2 top-1/2 -translate-y-1/2">
        {query ? (
          <button onClick={() => setQuery("")} className="rounded p-0.5 text-muted-foreground hover:text-foreground" aria-label="Clear search">
            <X className="size-3.5" />
          </button>
        ) : (
          <span className="hidden sm:inline-flex"><Kbd>Ctrl K</Kbd></span>
        )}
      </div>

      {show && (
        <div
          id={listId}
          role="listbox"
          className="anim-rise absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-lg border bg-popover shadow-pop"
        >
          {results.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-muted-foreground">No products match “{query.trim()}”</p>
          ) : (
            <ul className="p-1">
              {results.map((p, i) => {
                const f = forecasts.get(p.id);
                return (
                  <li key={p.id} role="option" aria-selected={i === active}>
                    <button
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(p.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left",
                        i === active && "bg-muted"
                      )}
                    >
                      <ProductAvatar product={p} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{p.name}</span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground">
                          {p.sku} · {p.quantity} in stock
                        </span>
                      </span>
                      {f && <StockStatusBadge status={f.stockStatus} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button
            onMouseEnter={() => setActive(results.length)}
            onClick={seeAll}
            className={cn(
              "flex w-full items-center justify-between border-t px-3 py-2 text-[13px] text-muted-foreground",
              active === results.length && "bg-muted text-foreground"
            )}
          >
            See all results in Products
            <ArrowRight className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
