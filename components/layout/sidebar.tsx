"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Bell,
  BarChart3,
  Settings,
  Store,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useProducts } from "@/hooks/use-products";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: Package },
  { href: "/alerts", label: "Alerts", icon: Bell, badge: "alerts" as const },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { stats } = useProducts();
  const alertCount = stats.lowStockCount + stats.outOfStockCount;

  return (
    <aside className="glass-sidebar hidden lg:flex lg:w-[260px] lg:shrink-0 lg:flex-col lg:border-r">
      <div className="flex h-[4.5rem] items-center gap-3 border-b border-border/60 px-5">
        <div className="logo-gradient flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-lg">
          <Store className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p
            className="truncate font-bold tracking-tight"
            style={{ fontFamily: "var(--font-syne)" }}
          >
            ShelfWatch
          </p>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Stock intelligence
          </p>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-1 p-4">
        <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          Menu
        </p>
        {navItems.map(({ href, label, icon: Icon, badge }) => {
          const active = pathname === href;
          const count = badge === "alerts" ? alertCount : 0;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                active
                  ? "bg-primary text-primary-foreground nav-active-glow"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </span>
              {count > 0 && (
                <span
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums",
                    active
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-destructive/15 text-destructive"
                  )}
                >
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="m-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">
            {stats.totalUnits}
          </span>{" "}
          units ·{" "}
          <span className="font-semibold text-primary">
            {stats.inventoryValue.toLocaleString("en-US", {
              style: "currency",
              currency: "USD",
              maximumFractionDigits: 0,
            })}
          </span>{" "}
          inventory value
        </p>
      </div>
    </aside>
  );
}
