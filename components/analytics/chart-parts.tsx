"use client";

import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/primitives";
import { TrendLabel } from "@/components/inventory/status";

export function Metric({
  label,
  value,
  sub,
  change,
  loading,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  change?: number | null;
  loading?: boolean;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-4 shadow-card" title={hint}>
      <p className="text-[13px] text-muted-foreground">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-28" />
      ) : (
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
          <span className="tabular text-2xl font-semibold tracking-tight">{value}</span>
          {change !== undefined && <TrendLabel value={change} />}
        </div>
      )}
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function ChartTooltip({
  active,
  payload,
  label,
  format,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string; dataKey?: string; payload?: Record<string, unknown> }[];
  label?: string;
  format: (v: number, key?: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-36 rounded-md border bg-popover px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-medium">{label}</p>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-sm" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="tabular font-medium">{format(Number(p.value ?? 0), String(p.dataKey))}</span>
        </div>
      ))}
    </div>
  );
}

export function BarList({
  rows,
  format,
  className,
}: {
  rows: { key: string; label: React.ReactNode; value: number; sub?: React.ReactNode }[];
  format: (v: number) => string;
  className?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className={cn("space-y-2.5", className)}>
      {rows.map((r) => (
        <li key={r.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate">{r.label}</span>
            <span className="tabular shrink-0 font-medium">
              {format(r.value)}
              {r.sub && <span className="ml-1.5 font-normal text-muted-foreground">{r.sub}</span>}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary/80" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Explainer({ children }: { children: React.ReactNode }) {
  return <p className="px-5 pb-4 text-xs leading-relaxed text-muted-foreground">{children}</p>;
}
