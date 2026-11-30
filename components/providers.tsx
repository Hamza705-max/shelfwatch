"use client";

import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { AppShell } from "@/components/layout/app-shell";
import { InventoryProvider } from "@/context/inventory-context";
import { ProductFormDialog } from "@/components/inventory/product-form-dialog";
import { ProductDetailSheet } from "@/components/inventory/product-detail-sheet";
import { StockActionDialog } from "@/components/inventory/stock-action-dialog";
import { WelcomeDialog } from "@/components/inventory/welcome-dialog";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <InventoryProvider>
        <AppShell>{children}</AppShell>
        <ProductDetailSheet />
        <ProductFormDialog />
        <StockActionDialog />
        <WelcomeDialog />
        <Toaster
          position="bottom-right"
          closeButton
          toastOptions={{
            className: "!rounded-lg !border !border-border !bg-popover !text-popover-foreground !shadow-pop !text-[13px]",
          }}
        />
      </InventoryProvider>
    </ThemeProvider>
  );
}
