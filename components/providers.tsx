"use client";

import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import { PUBLIC_PATHS } from "@/lib/site";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { AppShell } from "@/components/layout/app-shell";
import { LogoMark } from "@/components/layout/logo";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { InventoryProvider, useInventory } from "@/context/inventory-context";
import { AuthScreen } from "@/components/auth/auth-screen";
import { StoreSetup } from "@/components/auth/store-setup";
import { ProductFormDialog } from "@/components/inventory/product-form-dialog";
import { ProductDetailSheet } from "@/components/inventory/product-detail-sheet";
import { StockActionDialog } from "@/components/inventory/stock-action-dialog";
import { WelcomeDialog } from "@/components/inventory/welcome-dialog";
import { Button } from "@/components/ui/button";

function FullScreen({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">{children}</div>;
}

/** Signed out: sign-in screen. Signed in (or local mode): the app. */
function AuthGate({ children }: { children: React.ReactNode }) {
  const { status, user, error, retry } = useAuth();
  const pathname = usePathname();

  // Privacy and terms are readable by anyone, signed in or not.
  if (PUBLIC_PATHS.includes(pathname)) return <>{children}</>;

  if (status === "checking") {
    return (
      <FullScreen>
        <LogoMark className="size-9" />
        <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading" />
      </FullScreen>
    );
  }
  if (status === "error") {
    return (
      <FullScreen>
        <LogoMark className="size-9" />
        <p className="text-sm font-medium">Couldn&apos;t reach ShelfWatch</p>
        <p className="max-w-sm text-[13px] text-muted-foreground">{error}</p>
        <Button variant="outline" onClick={retry}>Try again</Button>
      </FullScreen>
    );
  }
  if (status === "signed_out") return <AuthScreen />;

  // Keyed by account so switching users never shows the previous user's data.
  return (
    <InventoryProvider key={user?.id ?? "local"}>
      <AppGate>{children}</AppGate>
    </InventoryProvider>
  );
}

/** New accounts set up their shop first; then the full app. */
function AppGate({ children }: { children: React.ReactNode }) {
  const { status } = useInventory();
  if (status === "setup") return <StoreSetup />;
  return (
    <>
      <AppShell>{children}</AppShell>
      <ProductDetailSheet />
      <ProductFormDialog />
      <StockActionDialog />
      <WelcomeDialog />
    </>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <AuthProvider>
        <AuthGate>{children}</AuthGate>
        <Toaster
          position="bottom-right"
          closeButton
          toastOptions={{
            className: "!rounded-lg !border !border-border !bg-popover !text-popover-foreground !shadow-pop !text-[13px]",
          }}
        />
      </AuthProvider>
    </ThemeProvider>
  );
}
