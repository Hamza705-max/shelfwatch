"use client";

import { useState, useEffect } from "react";
import {
  Download,
  RefreshCw,
  Trash2,
  Store,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProducts } from "@/hooks/use-products";

export default function SettingsPage() {
  const {
    settings,
    updateSettings,
    exportCsv,
    resetDemo,
    clearInventory,
    products,
  } = useProducts();
  const [threshold, setThreshold] = useState(
    settings.defaultLowStockThreshold.toString()
  );

  useEffect(() => {
    setThreshold(settings.defaultLowStockThreshold.toString());
  }, [settings.defaultLowStockThreshold]);
  const [clearOpen, setClearOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const saveThreshold = () => {
    const n = parseInt(threshold, 10);
    if (!isNaN(n) && n >= 0) {
      updateSettings({ defaultLowStockThreshold: n });
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 max-w-2xl">
      <PageHeader
        title="Settings"
        description="Configure defaults, export data, and manage your local inventory."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Inventory defaults</CardTitle>
          <CardDescription>
            Applied when adding new products (can override per product).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-2">
            <Label htmlFor="threshold">Default low-stock threshold</Label>
            <Input
              id="threshold"
              type="number"
              min={0}
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="min-h-[44px]"
            />
          </div>
          <Button onClick={saveThreshold} className="min-h-[44px] sm:w-auto w-full">
            Save
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Data & export</CardTitle>
          <CardDescription>
            {products.length} products stored locally in your browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button variant="outline" className="min-h-[44px]" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            className="min-h-[44px]"
            onClick={() => setResetOpen(true)}
          >
            <RefreshCw className="h-4 w-4" />
            Reset demo data
          </Button>
          <Button
            variant="destructive"
            className="min-h-[44px]"
            onClick={() => setClearOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            Clear all products
          </Button>
        </CardContent>
      </Card>

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="flex items-start gap-4 p-5">
          <div className="logo-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold">ShelfWatch v1.0</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Built for small retail shops. Data stays on your device — no
              account required.
            </p>
          </div>
        </CardContent>
      </Card>

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear all products?</DialogTitle>
            <DialogDescription>
              This removes every product from inventory. Activity log is kept.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setClearOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                clearInventory();
                setClearOpen(false);
              }}
            >
              Clear inventory
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset demo data?</DialogTitle>
            <DialogDescription>
              Replaces your inventory with the original demo products.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                resetDemo();
                setResetOpen(false);
              }}
            >
              Reset demo
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
