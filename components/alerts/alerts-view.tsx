"use client";

import { ConnectionError } from "@/components/inventory/connection-error";
import { useMemo, useState } from "react";
import { BellOff, CheckCircle2, Clock, Eye, MoreHorizontal, PackagePlus, Truck, X } from "lucide-react";
import { OrderListDialog } from "@/components/orders/order-list-dialog";
import { useInventory } from "@/context/inventory-context";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Skeleton, Switch } from "@/components/ui/primitives";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfidenceIndicator, ProductAvatar, SeverityBadge } from "@/components/inventory/status";
import { ALERT_TYPE_LABEL, type AlertSeverity, type AlertType, type InventoryAlert } from "@/lib/alerts";
import { cn, formatDate, formatRelativeTime } from "@/lib/utils";

const TYPES: AlertType[] = ["out_of_stock", "critical_stock", "predicted_stockout", "low_stock", "overstock", "unusual_sales"];

const SEVERITY_META: Record<AlertSeverity, { label: string; bar: string; hint: string }> = {
  critical: { label: "Critical", bar: "bg-critical", hint: "Act today" },
  high: { label: "High", bar: "bg-warning", hint: "Act in the next few days" },
  medium: { label: "Medium", bar: "bg-caution", hint: "Plan your next order" },
  low: { label: "Low", bar: "bg-border-strong", hint: "Worth a look" },
};

export function AlertsView() {
  const { alerts, allAlerts, status, snapshot, resolveAlert, dismissAlert, openStockAction, viewProduct } = useInventory();
  const [type, setType] = useState<AlertType | "all">("all");
  const [severity, setSeverity] = useState<AlertSeverity | "all">("all");
  const [showHandled, setShowHandled] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const openKeys = useMemo(() => new Set(alerts.map((a) => a.key)), [alerts]);
  const handled = useMemo(() => allAlerts.filter((a) => !openKeys.has(a.key)), [allAlerts, openKeys]);
  const source = showHandled ? handled : alerts;

  const typeCounts = useMemo(() => {
    const c = new Map<AlertType, number>();
    for (const a of source) c.set(a.type, (c.get(a.type) ?? 0) + 1);
    return c;
  }, [source]);

  const sevCounts = useMemo(() => {
    const c: Record<AlertSeverity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const a of alerts) c[a.severity]++;
    return c;
  }, [alerts]);

  const visible = source.filter((a) => (type === "all" || a.type === type) && (severity === "all" || a.severity === severity));

  const act = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch {
      /* toast shown */
    } finally {
      setBusy(null);
    }
  };

  const stateOf = (a: InventoryAlert) => snapshot?.alertStates.find((s) => s.key === a.key);

  return (
    <>
      <PageHeader
        title="Alerts"
        description="Stock problems ranked by how soon they'll cost you sales."
        actions={
          <>
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-muted-foreground">
              <Switch checked={showHandled} onCheckedChange={setShowHandled} aria-label="Show resolved and dismissed alerts" />
              Show resolved & dismissed
              {handled.length > 0 && <span className="tabular text-xs text-subtle-foreground">({handled.length})</span>}
            </label>
            <Button size="sm" onClick={() => setOrdersOpen(true)}>
              <Truck /> Order list
            </Button>
          </>
        }
      />
      <OrderListDialog open={ordersOpen} onOpenChange={setOrdersOpen} />

      {status === "error" ? (
        <ConnectionError />
      ) : (
        <div className="space-y-4">
          {/* Severity summary */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {(Object.keys(SEVERITY_META) as AlertSeverity[]).map((s) => {
              const m = SEVERITY_META[s];
              const active = severity === s;
              return (
                <button
                  key={s}
                  onClick={() => setSeverity(active ? "all" : s)}
                  aria-pressed={active}
                  className={cn(
                    "relative overflow-hidden rounded-lg border bg-card p-4 text-left shadow-card transition-colors hover:border-border-strong",
                    active && "border-foreground/30 ring-1 ring-foreground/10"
                  )}
                >
                  <span className={cn("absolute inset-y-0 left-0 w-[3px]", m.bar)} aria-hidden />
                  <p className="text-[13px] text-muted-foreground">{m.label}</p>
                  {status === "loading" ? (
                    <Skeleton className="mt-2 h-7 w-10" />
                  ) : (
                    <p className="tabular mt-1 text-2xl font-semibold tracking-tight">{sevCounts[s]}</p>
                  )}
                  <p className="mt-0.5 text-xs text-muted-foreground">{m.hint}</p>
                </button>
              );
            })}
          </div>

          <Card className="overflow-hidden">
            {/* Type filter */}
            <div className="scrollbar-none flex gap-1.5 overflow-x-auto border-b px-3 py-2.5">
              {(["all", ...TYPES] as const).map((t) => {
                const count = t === "all" ? source.length : typeCounts.get(t) ?? 0;
                const active = type === t;
                return (
                  <button
                    key={t}
                    onClick={() => setType(t)}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors",
                      active ? "border-foreground bg-foreground text-background" : "bg-card text-muted-foreground hover:border-border-strong hover:text-foreground"
                    )}
                  >
                    {t === "all" ? "All alerts" : ALERT_TYPE_LABEL[t]}
                    <span className={cn("tabular text-[11px]", active ? "opacity-70" : "text-subtle-foreground")}>{count}</span>
                  </button>
                );
              })}
              {severity !== "all" && (
                <button onClick={() => setSeverity("all")} className="ml-auto inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-xs text-muted-foreground hover:text-foreground">
                  <X className="size-3" /> {SEVERITY_META[severity].label} only
                </button>
              )}
            </div>

            {status === "loading" ? (
              <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
            ) : visible.length === 0 ? (
              <EmptyState
                icon={showHandled ? BellOff : CheckCircle2}
                title={showHandled ? "Nothing resolved or dismissed" : alerts.length === 0 ? "No open alerts" : "No alerts match this filter"}
                description={
                  showHandled
                    ? "Alerts you resolve or dismiss appear here."
                    : alerts.length === 0
                      ? "Stock levels look good. New alerts appear automatically as stock and sales change."
                      : "Try another alert type or severity."
                }
              />
            ) : (
              <ul className="divide-y">
                {visible.map((a) => {
                  const f = a.forecast;
                  const st = stateOf(a);
                  return (
                    <li key={a.key} className={cn("relative flex flex-col gap-3 px-4 py-4 sm:px-5 lg:flex-row lg:items-center", showHandled && "opacity-75")}>
                      <span className={cn("absolute inset-y-3 left-0 w-[3px] rounded-r", SEVERITY_META[a.severity].bar)} aria-hidden />

                      <div className="flex min-w-0 flex-1 gap-3">
                        <ProductAvatar product={a.product} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <SeverityBadge severity={a.severity} />
                            <Badge tone="outline">{ALERT_TYPE_LABEL[a.type]}</Badge>
                            {f.isEstimate && a.type !== "out_of_stock" && <Badge tone="warning">Estimate</Badge>}
                            {st && <Badge tone="neutral">{st.status === "resolved" ? "Resolved" : "Dismissed"} {formatRelativeTime(st.createdAt)}</Badge>}
                          </div>
                          <p className="mt-1.5 text-[13.5px] font-medium leading-snug">{a.title}</p>
                          <p className="mt-0.5 text-[13px] text-muted-foreground">{a.detail}</p>
                          <p className="mt-1.5 text-[13px]">
                            <span className="text-muted-foreground">Recommended: </span>
                            <span className="font-medium">{a.recommendedAction}</span>
                          </p>
                        </div>
                      </div>

                      <dl className="grid grid-cols-3 gap-4 text-[13px] lg:w-[340px] lg:shrink-0">
                        <div>
                          <dt className="text-xs text-muted-foreground">Stock</dt>
                          <dd className={cn("tabular font-medium", a.product.quantity === 0 && "text-critical")}>{a.product.quantity}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Stockout</dt>
                          <dd className="tabular font-medium">
                            {a.product.quantity === 0 ? "Now" : f.stockoutDate && (a.type !== "overstock") ? formatDate(f.stockoutDate) : "—"}
                          </dd>
                          {f.basis !== "no_data" && a.type !== "out_of_stock" && <dd className="mt-0.5"><ConfidenceIndicator forecast={f} compact /></dd>}
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Detected</dt>
                          <dd className="flex items-center gap-1 text-muted-foreground"><Clock className="size-3" />{formatRelativeTime(a.detectedAt)}</dd>
                        </div>
                      </dl>

                      <div className="flex shrink-0 items-center gap-1.5 lg:w-[210px] lg:justify-end">
                        {a.orderQty > 0 && !showHandled && (
                          <Button size="sm" onClick={() => openStockAction(a.product.id, "restock", a.orderQty)}>
                            <PackagePlus /> Restock now
                          </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => viewProduct(a.product.id)}>
                          <Eye /> <span className={cn(a.orderQty > 0 && !showHandled && "sr-only")}>View product</span>
                        </Button>
                        {!showHandled && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button size="icon-sm" variant="ghost" aria-label="More alert actions" loading={busy === a.key}>
                                {busy !== a.key && <MoreHorizontal />}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                              <DropdownMenuItem onSelect={() => act(a.key, () => resolveAlert(a))}>
                                <CheckCircle2 /> Mark as resolved
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => act(a.key, () => dismissAlert(a))}>
                                <BellOff /> Dismiss for 24 hours
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {!showHandled && visible.length > 0 && (
              <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">
                Resolved alerts reopen if the product&apos;s stock changes and the problem is still there. Dismissed alerts come back after 24 hours.
              </p>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
