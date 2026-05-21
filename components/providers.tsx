"use client";

import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { AppShell } from "@/components/layout/app-shell";
import { ProductsProvider } from "@/context/products-context";
import { WelcomeDialog } from "@/components/onboarding/welcome-dialog";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <ProductsProvider>
        <AppShell>{children}</AppShell>
        <WelcomeDialog />
        <Toaster richColors position="top-right" closeButton />
      </ProductsProvider>
    </ThemeProvider>
  );
}
