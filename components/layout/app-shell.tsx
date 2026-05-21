"use client";

import { usePathname } from "next/navigation";
import { Store } from "lucide-react";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";

const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/products": "Products",
  "/alerts": "Alerts",
  "/analytics": "Analytics",
  "/settings": "Settings",
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const title = pageTitles[pathname] ?? "ShelfWatch";

  return (
    <div className="flex min-h-screen min-h-[100dvh]">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-panel sticky top-0 z-30 flex h-14 items-center justify-between px-4 lg:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="logo-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white shadow-md">
              <Store className="h-4 w-4" />
            </div>
            <span
              className="truncate font-bold"
              style={{ fontFamily: "var(--font-syne)" }}
            >
              {title}
            </span>
          </div>
          <ThemeToggle />
        </header>

        <header className="glass-panel sticky top-0 z-30 hidden h-14 items-center justify-between border-b px-6 lg:flex">
          <p className="text-sm font-medium text-muted-foreground">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <ThemeToggle />
        </header>

        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:p-6 lg:p-8 lg:pb-8">
          {children}
        </main>
        <MobileNav />
      </div>
    </div>
  );
}
