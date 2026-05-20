"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Package, Sparkles, Store } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: Package },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="glass-sidebar hidden lg:flex lg:w-[260px] lg:flex-col lg:border-r">
      <div className="flex h-[4.5rem] items-center gap-3 border-b border-border/60 px-5">
        <div className="logo-gradient flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-lg">
          <Store className="h-5 w-5" />
        </div>
        <div>
          <p
            className="font-display text-lg font-bold tracking-tight"
            style={{ fontFamily: "var(--font-syne)" }}
          >
            ShelfWatch
          </p>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Stock intelligence
          </p>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          Menu
        </p>
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                active
                  ? "bg-primary text-primary-foreground nav-active-glow"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 transition-transform duration-200",
                  !active && "group-hover:scale-110"
                )}
              />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="m-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
        <div className="mb-2 flex items-center gap-2 text-primary">
          <Sparkles className="h-4 w-4" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            AI Insights
          </span>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Restock predictions based on your daily sales velocity — built for
          small shop owners.
        </p>
      </div>
    </aside>
  );
}
