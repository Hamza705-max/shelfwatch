"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, ShoppingCart, X } from "lucide-react";
import { LogoMark } from "./logo";
import { GlobalSearch } from "./global-search";
import { MobileNav } from "./mobile-nav";
import { Sidebar } from "./sidebar";
import { NotificationsMenu, ProfileMenu, StoreSwitcher } from "./topbar-menus";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileSearch, setMobileSearch] = useState(false);
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:shadow-pop"
      >
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop top bar */}
        <header className="sticky top-0 z-30 hidden h-14 items-center gap-4 border-b bg-background/85 px-6 backdrop-blur lg:flex">
          <GlobalSearch className="max-w-md" />
          <div className="ml-auto flex items-center gap-1.5">
            <StoreSwitcher className="max-w-56" />
            <NotificationsMenu />
            <ProfileMenu />
          </div>
        </header>

        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur lg:hidden">
          {mobileSearch ? (
            <div className="flex h-14 items-center gap-2 px-3">
              <GlobalSearch autoFocus onClose={() => setMobileSearch(false)} />
              <button
                onClick={() => setMobileSearch(false)}
                className="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                aria-label="Close search"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <div className="flex h-14 items-center gap-2 px-3">
              <LogoMark className="size-7 shrink-0" />
              <StoreSwitcher className="min-w-0 flex-1 border-transparent bg-transparent shadow-none" />
              <button
                onClick={() => setMobileSearch(true)}
                className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                aria-label="Search products"
              >
                <Search className="size-[18px]" />
              </button>
              <NotificationsMenu />
              <ProfileMenu />
            </div>
          )}
        </header>

        <main
          id="main"
          className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-[calc(8.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-7"
        >
          {children}
        </main>
        {/* Phones: one tap to the till from anywhere (except the till itself). */}
        {pathname !== "/sell" && (
          <Link
            href="/sell"
            className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-pop transition-colors hover:bg-primary-hover lg:hidden"
          >
            <ShoppingCart className="size-4" /> Sell
          </Link>
        )}
        <MobileNav />
      </div>
    </div>
  );
}
