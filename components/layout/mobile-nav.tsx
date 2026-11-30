"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useInventory } from "@/context/inventory-context";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isActive } from "./nav-items";

export function MobileNav() {
  const pathname = usePathname();
  const { alerts } = useInventory();
  const urgent = alerts.filter((a) => a.severity === "critical" || a.severity === "high").length;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <span className="relative">
                  <Icon className="size-5" />
                  {href === "/alerts" && urgent > 0 && (
                    <span className="tabular absolute -right-2 -top-1.5 min-w-4 rounded-full bg-critical px-1 text-center text-[10px] font-semibold leading-4 text-white">
                      {urgent}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
