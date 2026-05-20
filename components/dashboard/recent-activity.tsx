"use client";

import { History, Plus, Pencil, Trash2, Package } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelativeTime } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { Activity, ActivityType } from "@/types";

const config: Record<
  ActivityType,
  { icon: typeof Plus; color: string }
> = {
  add: { icon: Plus, color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  edit: { icon: Pencil, color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  delete: { icon: Trash2, color: "bg-red-500/10 text-red-600 dark:text-red-400" },
  stock_adjust: { icon: Package, color: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
};

interface RecentActivityProps {
  activities: Activity[];
  loaded: boolean;
}

export function RecentActivity({ activities, loaded }: RecentActivityProps) {
  if (!loaded) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-36 skeleton-shimmer" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-xl skeleton-shimmer" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="animate-in fade-in duration-500">
      <CardHeader className="flex flex-row items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <History className="h-4 w-4" />
        </div>
        <CardTitle>Recent Activity</CardTitle>
      </CardHeader>
      <CardContent>
        {activities.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No activity yet.
          </p>
        ) : (
          <ul className="space-y-1">
            {activities.slice(0, 8).map((activity) => {
              const { icon: Icon, color } = config[activity.type];
              return (
                <li
                  key={activity.id}
                  className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/50"
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                      color
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {activity.message}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatRelativeTime(activity.timestamp)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
