"use client";

import { useState } from "react";
import { BellRing, LineChart, PackageSearch } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

export function WelcomeDialog() {
  const { status, settings, store } = useInventory();
  const open = status === "ready" && !!settings && !settings.onboardingComplete;
  return open ? <WelcomeContent key={store?.id} /> : null;
}

function WelcomeContent() {
  const { settings, store, products, saveSettings, updateStore, clearInventory, loadDemoData } = useInventory();
  const [owner, setOwner] = useState(settings?.ownerName ?? "");
  const [shop, setShop] = useState(store?.name ?? "");
  const [busy, setBusy] = useState<"demo" | "empty" | null>(null);

  const finish = async (mode: "demo" | "empty") => {
    setBusy(mode);
    try {
      if (store && shop.trim() && shop.trim() !== store.name) {
        await updateStore({ ...store, name: shop.trim() });
      }
      if (mode === "empty" && products.length > 0) await clearInventory();
      if (mode === "demo" && products.length === 0) await loadDemoData();
      await saveSettings({ onboardingComplete: true, ownerName: owner.trim() }, true);
    } catch {
      /* toast already shown */
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && finish("demo")}>
      <DialogContent size="md" title="Welcome to ShelfWatch" description="Know what to reorder, and when, before you run out.">
        <DialogBody className="space-y-5">
          <ul className="grid gap-3 sm:grid-cols-3">
            {[
              { icon: PackageSearch, title: "Track stock", body: "Record sales and deliveries in a tap." },
              { icon: BellRing, title: "Predict stockouts", body: "Forecasts from your real sales history." },
              { icon: LineChart, title: "See what sells", body: "Revenue, fast movers and dead stock." },
            ].map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-md border p-3">
                <Icon className="mb-2 size-4 text-primary" />
                <p className="text-[13px] font-medium">{title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Shop name" htmlFor="welcome-shop">
              <Input id="welcome-shop" value={shop} onChange={(e) => setShop(e.target.value)} />
            </Field>
            <Field label="Your name" htmlFor="welcome-owner" hint="Optional">
              <Input id="welcome-owner" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="e.g. Thandi" />
            </Field>
          </div>
          <p className="rounded-md bg-muted/70 px-3 py-2 text-xs text-muted-foreground">
            {products.length > 0
              ? "A demo store with 60 days of sample sales is loaded so you can see forecasts straight away. You can clear it any time in Settings."
              : "Start with sample data to see how forecasts work, or start empty and add your own products."}
          </p>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => finish("empty")} loading={busy === "empty"} disabled={!!busy}>
            Start with an empty store
          </Button>
          <Button onClick={() => finish("demo")} loading={busy === "demo"} disabled={!!busy}>
            Explore with demo data
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
