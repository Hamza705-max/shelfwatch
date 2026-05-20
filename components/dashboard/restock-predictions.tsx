"use client";

import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { predictRestock } from "@/lib/predictions";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

interface RestockPredictionsProps {
  products: Product[];
  loaded: boolean;
}

export function RestockPredictions({
  products,
  loaded,
}: RestockPredictionsProps) {
  const predictions = [...products]
    .map(predictRestock)
    .sort((a, b) => a.daysRemaining - b.daysRemaining)
    .slice(0, 5);

  if (!loaded) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-48 skeleton-shimmer" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl skeleton-shimmer" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="animate-in fade-in duration-500 overflow-hidden">
      <div className="h-1 w-full bg-gradient-to-r from-primary via-emerald-400 to-teal-500" />
      <CardHeader className="flex flex-row items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <CardTitle>Restock Predictions</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            stock ÷ avg daily sales
          </p>
        </div>
      </CardHeader>
      <CardContent>
        {predictions.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Add products to see forecasts.
          </p>
        ) : (
          <ul className="space-y-2">
            {predictions.map((p, i) => (
              <li
                key={p.productId}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors hover:bg-muted/40",
                  i === 0 && p.urgency === "critical" && "border-destructive/30 bg-destructive/5"
                )}
              >
                <span className="text-sm font-medium leading-snug">
                  {p.message}
                </span>
                <Badge
                  variant={
                    p.urgency === "critical"
                      ? "destructive"
                      : p.urgency === "warning"
                        ? "warning"
                        : "success"
                  }
                  className="shrink-0 tabular-nums"
                >
                  {p.daysRemaining}d
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
