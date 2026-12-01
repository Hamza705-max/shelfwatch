"use client";

import { ConnectionError } from "@/components/inventory/connection-error";
import Link from "next/link";
import { Bell, Plus } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { useAuth } from "@/context/auth-context";
import { useMounted } from "@/lib/use-mounted";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { GettingStarted } from "@/components/dashboard/getting-started";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { RestockPredictions } from "@/components/dashboard/restock-predictions";
import { FastMovers, InventoryHealth, RecentActivity, StockOverview } from "@/components/dashboard/overview-panels";

function greeting(d: Date) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const { settings, store, status, alerts, products, openProductForm } = useInventory();
  const mounted = useMounted();
  const now = new Date();
  const { user } = useAuth();
  const firstName = (user?.name || settings?.ownerName)?.split(" ")[0];
  const urgent = alerts.filter((a) => a.severity === "critical").length;

  return (
    <>
      <PageHeader
        title={mounted ? `${greeting(now)}${firstName ? `, ${firstName}` : ""}` : "Dashboard"}
        description={
          <>
            {mounted ? now.toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : " "}
            {store && <> · {store.name}</>}
          </>
        }
        actions={
          <>
            {urgent > 0 && (
              <Button variant="outline" asChild>
                <Link href="/alerts">
                  <Bell className="text-critical" /> {urgent} critical alert{urgent === 1 ? "" : "s"}
                </Link>
              </Button>
            )}
            <Button onClick={() => openProductForm()}>
              <Plus /> Add product
            </Button>
          </>
        }
      />

      {status === "error" ? (
        <ConnectionError />
      ) : status === "ready" && products.length === 0 ? (
        <div className="max-w-3xl">
          <GettingStarted />
        </div>
      ) : (
        <div className="space-y-4">
          <KpiCards />
          <RestockPredictions />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="grid content-start gap-4">
              <StockOverview />
              <InventoryHealth />
            </div>
            <FastMovers />
            <div className="md:col-span-2 xl:col-span-1">
              <RecentActivity />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
