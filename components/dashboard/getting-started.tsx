"use client";

import { useState } from "react";
import Link from "next/link";
import { BellRing, PackagePlus, ScanLine, ShoppingCart, Sparkles } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BarcodeScannerDialog } from "@/components/inventory/barcode-scanner";

/** Shown on the dashboard until the shop has its first product. */
export function GettingStarted() {
  const { store, products, openProductForm, viewProduct, loadDemoData } = useInventory();
  const [scanOpen, setScanOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);

  const steps = [
    {
      icon: PackagePlus,
      title: "Add your products",
      body: "Scan a product's barcode with your phone camera, or type it in. Add the price, how many you have, and the lowest number you want to keep.",
      action: (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setScanOpen(true)}>
            <ScanLine /> Scan a barcode
          </Button>
          <Button size="sm" variant="outline" onClick={() => openProductForm()}>
            Add without scanning
          </Button>
        </div>
      ),
    },
    {
      icon: ShoppingCart,
      title: "Record sales and deliveries",
      body: "Open a product and tap Record sale when you sell, or Receive stock when a delivery arrives. Stock levels update straight away.",
    },
    {
      icon: BellRing,
      title: "Get warned before you run out",
      body: "After a few days of sales, ShelfWatch shows what will run out first and how much to order. Alerts list anything that needs attention today.",
    },
  ];

  return (
    <Card className="overflow-hidden">
      <div className="border-b bg-primary-soft/50 px-5 py-5 sm:px-6">
        <p className="text-xs font-medium uppercase tracking-wider text-primary">Get started</p>
        <h2 className="mt-1 text-lg font-semibold tracking-tight">Set up {store?.name ?? "your shop"} in three steps</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">It takes about a minute per product. You can do it from your phone.</p>
      </div>
      <ol className="divide-y">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-4 px-5 py-4 sm:px-6">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-card text-[13px] font-semibold text-muted-foreground">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-medium">
                <s.icon className="size-4 text-primary" /> {s.title}
              </p>
              <p className="mt-1 text-[13px] text-muted-foreground">{s.body}</p>
              {s.action && <div className="mt-3">{s.action}</div>}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-2 border-t bg-muted/30 px-5 py-3 text-[13px] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <span className="text-muted-foreground">Want to look around first?</span>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="ghost"
            loading={loadingDemo}
            onClick={async () => {
              setLoadingDemo(true);
              try {
                await loadDemoData();
              } catch {
                /* toast shown */
              } finally {
                setLoadingDemo(false);
              }
            }}
          >
            <Sparkles /> Fill with sample products
          </Button>
          <Button size="sm" variant="ghost" asChild>
            <Link href="/settings#store">Edit shop details</Link>
          </Button>
        </div>
      </div>
      <BarcodeScannerDialog
        open={scanOpen}
        onOpenChange={setScanOpen}
        title="Scan your first product"
        description="Point the camera at the barcode. It scans automatically."
        onDetected={(raw) => {
          const code = raw.trim().toUpperCase();
          const existing = products.find((p) => p.sku.toUpperCase() === code);
          if (existing) viewProduct(existing.id);
          else openProductForm(undefined, { sku: code });
        }}
      />
    </Card>
  );
}
