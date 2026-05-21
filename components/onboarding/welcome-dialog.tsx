"use client";

import { Package, Sparkles, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProducts } from "@/hooks/use-products";

export function WelcomeDialog() {
  const { settings, loaded, completeOnboarding } = useProducts();
  const open = loaded && !settings.onboardingComplete;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && completeOnboarding()}>
      <DialogContent className="max-w-md sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-gradient text-xl">
            Welcome to ShelfWatch
          </DialogTitle>
          <DialogDescription>
            Your smart inventory assistant for small retail shops. Demo data is
            loaded — explore the app or add your own products.
          </DialogDescription>
        </DialogHeader>
        <ul className="grid gap-3 py-2 sm:grid-cols-3">
          {[
            { icon: Package, label: "Track stock", desc: "CRUD + quick adjust" },
            { icon: Sparkles, label: "AI forecasts", desc: "Restock predictions" },
            { icon: BarChart3, label: "Analytics", desc: "Charts & exports" },
          ].map(({ icon: Icon, label, desc }) => (
            <li
              key={label}
              className="rounded-xl border bg-muted/30 p-3 text-center"
            >
              <Icon className="mx-auto mb-2 h-5 w-5 text-primary" />
              <p className="text-sm font-semibold">{label}</p>
              <p className="text-xs text-muted-foreground">{desc}</p>
            </li>
          ))}
        </ul>
        <Button className="w-full" size="lg" onClick={completeOnboarding}>
          Get started
        </Button>
      </DialogContent>
    </Dialog>
  );
}
