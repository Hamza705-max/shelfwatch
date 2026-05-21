"use client";

import { cn } from "@/lib/utils";
import type { StockFilter } from "@/types";

const filters: { value: StockFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
  { value: "healthy", label: "Healthy" },
];

interface FilterChipsProps {
  value: StockFilter;
  onChange: (v: StockFilter) => void;
  counts: Record<StockFilter, number>;
}

export function FilterChips({ value, onChange, counts }: FilterChipsProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
      {filters.map((f) => (
        <button
          key={f.value}
          type="button"
          onClick={() => onChange(f.value)}
          className={cn(
            "shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition-all min-h-[36px]",
            value === f.value
              ? "bg-primary text-primary-foreground shadow-md"
              : "bg-muted/80 text-muted-foreground hover:bg-muted"
          )}
        >
          {f.label}
          <span
            className={cn(
              "ml-1.5 tabular-nums",
              value === f.value ? "opacity-90" : "opacity-60"
            )}
          >
            {counts[f.value]}
          </span>
        </button>
      ))}
    </div>
  );
}
