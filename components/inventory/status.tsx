"use client";

import { Badge } from "@/components/ui/badge";
import { useInventory } from "@/context/inventory-context";
import type { AlertSeverity } from "@/lib/alerts";
import {
  URGENCY_HINT,
  URGENCY_LABEL,
  type Confidence,
  type ProductForecast,
  type StockStatus,
  type Urgency,
} from "@/lib/forecast";
import { cn, formatMoney, initials } from "@/lib/utils";
import type { Product } from "@/types";

export function StockStatusBadge({ status }: { status: StockStatus }) {
  if (status === "out") return <Badge tone="critical" dot>Out of stock</Badge>;
  if (status === "low") return <Badge tone="warning" dot>Low stock</Badge>;
  return <Badge tone="success" dot>In stock</Badge>;
}

const URGENCY_TONE: Record<Urgency, "critical" | "warning" | "neutral" | "success"> = {
  critical: "critical",
  high: "warning",
  medium: "neutral",
  healthy: "success",
};

export function UrgencyBadge({ urgency, withHint }: { urgency: Urgency; withHint?: boolean }) {
  return (
    <Badge tone={URGENCY_TONE[urgency]} title={URGENCY_HINT[urgency]} className={cn(urgency === "medium" && "border-caution/30 bg-caution/10 text-[hsl(40_80%_30%)] dark:text-caution")}>
      <span
        className={cn(
          "size-1.5 rounded-full",
          urgency === "critical" && "bg-critical",
          urgency === "high" && "bg-warning",
          urgency === "medium" && "bg-caution",
          urgency === "healthy" && "bg-success"
        )}
        aria-hidden
      />
      {URGENCY_LABEL[urgency]}
      {withHint && <span className="font-normal opacity-75">· {URGENCY_HINT[urgency]}</span>}
    </Badge>
  );
}

export function SeverityBadge({ severity }: { severity: AlertSeverity }) {
  const map = {
    critical: { tone: "critical", label: "Critical" },
    high: { tone: "warning", label: "High" },
    medium: { tone: "neutral", label: "Medium" },
    low: { tone: "outline", label: "Low" },
  } as const;
  const m = map[severity];
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

const CONFIDENCE_BARS: Record<Confidence, number> = { high: 3, medium: 2, low: 1 };

/** Signal-strength style indicator + label. Estimates are always marked. */
export function ConfidenceIndicator({ forecast, compact }: { forecast: ProductForecast; compact?: boolean }) {
  if (forecast.basis === "no_data") {
    return <span className="text-xs text-subtle-foreground" title={forecast.explanation}>No data</span>;
  }
  const bars = CONFIDENCE_BARS[forecast.confidence];
  const label = forecast.basis === "owner_estimate" ? "Estimate" : forecast.confidence === "low" ? "Low · estimate" : forecast.confidence === "high" ? "High" : "Medium";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" title={forecast.explanation}>
      <span className="flex items-end gap-[2px]" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn(
              "w-[3px] rounded-sm",
              i === 1 ? "h-1.5" : i === 2 ? "h-2.5" : "h-3.5",
              i <= bars
                ? forecast.isEstimate
                  ? "bg-warning"
                  : "bg-primary"
                : "bg-border-strong"
            )}
          />
        ))}
      </span>
      {!compact && <span>{label}</span>}
      <span className="sr-only">Forecast confidence: {label}</span>
    </span>
  );
}

export function ProductAvatar({ product, size = "md" }: { product: Pick<Product, "name" | "imageUrl">; size?: "sm" | "md" | "lg" }) {
  const dims = size === "sm" ? "size-7 text-[10px]" : size === "lg" ? "size-12 text-sm" : "size-8 text-[11px]";
  if (product.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={product.imageUrl}
        alt=""
        className={cn(dims, "shrink-0 rounded-md border object-cover")}
        loading="lazy"
      />
    );
  }
  return (
    <span
      className={cn(
        dims,
        "flex shrink-0 items-center justify-center rounded-md border bg-muted font-semibold text-muted-foreground"
      )}
      aria-hidden
    >
      {initials(product.name)}
    </span>
  );
}

/** Formats money in the active store's currency. */
export function useMoney() {
  const { store } = useInventory();
  const currency = store?.currency ?? "ZAR";
  return (amount: number, opts?: { compact?: boolean; decimals?: boolean }) =>
    formatMoney(amount, currency, opts);
}

export function TrendLabel({ value, className }: { value: number | null; className?: string }) {
  if (value === null) return <span className={cn("text-xs text-subtle-foreground", className)}>No comparison</span>;
  const pct = Math.round(value * 1000) / 10;
  const up = pct > 0;
  const flat = Math.abs(pct) < 0.5;
  return (
    <span
      className={cn(
        "tabular text-xs font-medium",
        flat ? "text-muted-foreground" : up ? "text-success" : "text-critical",
        className
      )}
    >
      {flat ? "0%" : `${up ? "↑" : "↓"} ${Math.abs(pct)}%`}
    </span>
  );
}
