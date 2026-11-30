"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Bell, Check, LogOut, ChevronsUpDown, Download, Monitor, Moon, Plus, Settings, Store as StoreIcon, Sun, UserRound } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { useAuth } from "@/context/auth-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { ValidationError, defaultStoreInput } from "@/lib/domain";
import { cn, formatRelativeTime, initials } from "@/lib/utils";
import { CURRENCIES, type CurrencyCode } from "@/types";

export function StoreSwitcher({ className }: { className?: string }) {
  const { stores, store, switchStore, status } = useInventory();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            "flex h-9 min-w-0 items-center gap-2 rounded-md border bg-card px-2.5 text-left text-[13px] shadow-card transition-colors hover:bg-muted data-[state=open]:bg-muted",
            className
          )}
          aria-label="Switch store"
          disabled={status === "loading" && !store}
        >
          <StoreIcon className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate font-medium">{store?.name ?? "Loading…"}</span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-subtle-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>Stores</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={store?.id} onValueChange={switchStore}>
            {stores.map((s) => (
              <DropdownMenuRadioItem key={s.id} value={s.id}>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{s.name}</span>
                  {s.location && <span className="block truncate text-xs text-muted-foreground">{s.location}</span>}
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setAdding(true)}>
            <Plus /> Add a store
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings#store"><Settings /> Store profile</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AddStoreDialog open={adding} onOpenChange={setAdding} />
    </>
  );
}

function AddStoreDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { createStore, store } = useInventory();
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(store?.currency ?? "ZAR");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createStore({ ...defaultStoreInput(), name, location, currency });
      onOpenChange(false);
      setName("");
      setLocation("");
      setErrors({});
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fields);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" title="Add a store" description="Each store keeps its own products, stock and history.">
        <form onSubmit={submit} noValidate>
          <DialogBody className="space-y-4">
            <Field label="Store name" htmlFor="new-store-name" required error={errors.name}>
              <Input id="new-store-name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} autoFocus placeholder="e.g. Station Road branch" />
            </Field>
            <Field label="Location" htmlFor="new-store-location">
              <Input id="new-store-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Street, town" />
            </Field>
            <Field label="Currency" htmlFor="new-store-currency">
              <NativeSelect id="new-store-currency" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </NativeSelect>
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create store</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NotificationsMenu() {
  const { alerts, viewProduct, openStockAction, settings } = useInventory();
  const router = useRouter();
  const enabled = (a: (typeof alerts)[number]) => {
    if (!settings) return true;
    if (a.severity === "critical") return settings.notifyCritical;
    if (a.type === "predicted_stockout") return settings.notifyPredictedStockout;
    if (a.type === "low_stock") return settings.notifyLowStock;
    return true;
  };
  const items = alerts.filter(enabled);
  const urgent = items.filter((a) => a.severity === "critical" || a.severity === "high").length;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="relative flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=open]:bg-muted"
        aria-label={`Notifications${urgent ? `, ${urgent} urgent` : ""}`}
      >
        <Bell className="size-[18px]" />
        {urgent > 0 && (
          <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-critical ring-2 ring-card" aria-hidden />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[min(380px,calc(100vw-1rem))] p-0">
        <div className="flex items-center justify-between border-b px-3.5 py-2.5">
          <p className="text-[13px] font-semibold">Notifications</p>
          <span className="text-xs text-muted-foreground">{items.length} open</span>
        </div>
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-4 py-8 text-center">
            <Check className="size-5 text-success" />
            <p className="text-[13px] font-medium">You&apos;re all caught up</p>
            <p className="text-xs text-muted-foreground">No stock issues need attention.</p>
          </div>
        ) : (
          <div className="max-h-[360px] overflow-y-auto p-1">
            {items.slice(0, 6).map((a) => (
              <DropdownMenuItem
                key={a.key}
                className="items-start gap-3 px-2.5 py-2"
                onSelect={() => viewProduct(a.product.id)}
              >
                <span
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    a.severity === "critical" ? "bg-critical" : a.severity === "high" ? "bg-warning" : a.severity === "medium" ? "bg-caution" : "bg-border-strong"
                  )}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium leading-snug text-foreground">{a.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{a.recommendedAction}</span>
                </span>
                <span className="shrink-0 text-[11px] text-subtle-foreground">{formatRelativeTime(a.detectedAt)}</span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 border-t p-1.5">
          {items[0]?.orderQty ? (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => openStockAction(items[0].product.id, "restock", items[0].orderQty)}
            >
              Restock most urgent
            </Button>
          ) : <span />}
          <Button size="xs" variant="ghost" onClick={() => router.push("/alerts")}>
            Open alert centre
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ProfileMenu() {
  const { settings, store, exportCsv } = useInventory();
  const { user, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const name = user?.name || settings?.ownerName || "Shop owner";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center gap-2 rounded-md p-1 transition-colors hover:bg-muted data-[state=open]:bg-muted"
        aria-label="Account menu"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
          {name !== "Shop owner" ? initials(name) : <UserRound className="size-4" />}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <div className="px-2 py-1.5">
          <p className="truncate text-[13px] font-medium">{name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {user?.email || settings?.ownerEmail || settings?.ownerRole || "Owner"} · {store?.name}
          </p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings#account"><UserRound /> Account settings</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => exportCsv()}>
          <Download /> Export inventory (CSV)
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light"><Sun /> Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark"><Moon /> Dark</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system"><Monitor /> System</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        {user && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void signOut()}>
              <LogOut /> Sign out
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
