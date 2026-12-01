"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cloud, HardDrive, ShoppingCart } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { NAV_ITEMS, isActive } from "./nav-items";

export function Sidebar() {
  const pathname = usePathname();
  const { alerts, backend, status } = useInventory();
  const urgent = alerts.filter((a) => a.severity === "critical" || a.severity === "high").length;

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card lg:flex">
      <div className="flex h-14 items-center px-4">
        <Logo />
      </div>

      <div className="px-2.5 pb-1 pt-1">
        <Link
          href="/sell"
          aria-current={pathname === "/sell" ? "page" : undefined}
          className={cn(
            "flex h-9 items-center justify-center gap-2 rounded-md bg-primary text-[13.5px] font-medium text-primary-foreground shadow-card transition-colors hover:bg-primary-hover",
            pathname === "/sell" && "ring-2 ring-primary/30 ring-offset-1 ring-offset-card"
          )}
        >
          <ShoppingCart className="size-4" /> Sell
        </Link>
      </div>

      <nav className="flex-1 space-y-0.5 px-2.5 py-2" aria-label="Main">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13.5px] font-medium transition-colors",
                active
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
              )}
            >
              <Icon className={cn("size-4", active ? "text-primary" : "text-subtle-foreground group-hover:text-muted-foreground")} />
              <span className="flex-1">{label}</span>
              {href === "/alerts" && status === "ready" && urgent > 0 && (
                <span className="tabular rounded-full bg-critical px-1.5 py-px text-[10.5px] font-semibold text-white">
                  {urgent}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t p-3">
        <Link
          href="/settings#data"
          className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted"
        >
          {backend === "cloudflare" ? <Cloud className="size-3.5" /> : <HardDrive className="size-3.5" />}
          <span className="flex-1">
            {backend === "cloudflare" ? "Synced to your account" : "Saved on this device"}
          </span>
          <span
            className={cn(
              "size-1.5 rounded-full",
              status === "error" ? "bg-critical" : status === "loading" ? "bg-caution" : "bg-success"
            )}
            aria-label={status === "error" ? "Connection error" : status === "loading" ? "Loading" : "Connected"}
          />
        </Link>
      </div>
    </aside>
  );
}
