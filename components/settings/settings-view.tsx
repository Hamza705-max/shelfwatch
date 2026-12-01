"use client";

import { ConnectionError } from "@/components/inventory/connection-error";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Cloud, Database, Download, HardDrive, KeyRound, LogOut, RefreshCw, Trash2 } from "lucide-react";
import { useInventory } from "@/context/inventory-context";
import { useAuth } from "@/context/auth-context";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { Skeleton, Switch } from "@/components/ui/primitives";
import { Badge } from "@/components/ui/badge";
import { ValidationError } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { CURRENCIES, type StoreInput, type StoreSettings } from "@/types";

const SECTIONS = [
  { id: "store", label: "Store profile" },
  { id: "inventory", label: "Inventory" },
  { id: "notifications", label: "Notifications" },
  { id: "account", label: "Account" },
  { id: "data", label: "Data & sync" },
];

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function SettingsView() {
  const { status, store, settings } = useInventory();
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
  const active = SECTIONS.some((s) => s.id === hash) ? hash : "store";

  useEffect(() => {
    if (hash && status === "ready") document.getElementById(hash)?.scrollIntoView({ block: "start" });
  }, [hash, status]);

  return (
    <>
      <PageHeader title="Settings" description="Store details, forecasting rules and preferences." />
      {status === "error" ? (
        <ConnectionError />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[200px_1fr]">
          <nav aria-label="Settings sections" className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 lg:sticky lg:top-20 lg:mx-0 lg:flex-col lg:self-start lg:px-0">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={cn(
                  "shrink-0 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                  active === s.id ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                {s.label}
              </a>
            ))}
          </nav>
          <div className="min-w-0 max-w-3xl space-y-5">
            {status === "loading" || !store || !settings ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-56" />)
            ) : (
              <>
                <StoreSection key={`s-${store.id}`} />
                <InventorySection key={`i-${store.id}`} />
                <NotificationsSection key={`n-${store.id}`} />
                <AccountSection key={`a-${store.id}`} />
                <DataSection />
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Section({ id, title, description, children, footer }: { id: string; title: string; description: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-20">
      <CardHeader title={title} description={description} className="border-b pb-4" />
      <CardBody className="pt-5">{children}</CardBody>
      {footer && <CardFooter className="justify-end bg-muted/30">{footer}</CardFooter>}
    </Card>
  );
}

function SaveBar({ dirty, saving, onReset }: { dirty: boolean; saving: boolean; onReset: () => void }) {
  return (
    <>
      {dirty && <span className="mr-auto text-xs text-muted-foreground">Unsaved changes</span>}
      <Button type="button" variant="ghost" size="sm" onClick={onReset} disabled={!dirty || saving}>Discard</Button>
      <Button type="submit" size="sm" disabled={!dirty} loading={saving}>Save changes</Button>
    </>
  );
}

function StoreSection() {
  const { store, updateStore } = useInventory();
  const initial: StoreInput = {
    name: store!.name,
    location: store!.location,
    phone: store!.phone,
    email: store!.email,
    currency: store!.currency,
    businessType: store!.businessType,
    registrationNumber: store!.registrationNumber,
  };
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = (k: keyof StoreInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await updateStore(form);
          setErrors({});
        } catch (err) {
          if (err instanceof ValidationError) setErrors(err.fields);
        } finally {
          setSaving(false);
        }
      }}
    >
      <Section id="store" title="Store profile" description="Shown in the store switcher and on exports." footer={<SaveBar dirty={dirty} saving={saving} onReset={() => { setForm(initial); setErrors({}); }} />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Store name" htmlFor="st-name" required error={errors.name}>
            <Input id="st-name" value={form.name} onChange={set("name")} aria-invalid={!!errors.name} />
          </Field>
          <Field label="Business type" htmlFor="st-type">
            <NativeSelect id="st-type" value={form.businessType} onChange={set("businessType")}>
              {["Convenience store", "Spaza shop", "Mini-market", "Tuck shop", "Kiosk", "Pharmacy", "Hardware store", "Other retail"].map((t) => <option key={t}>{t}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Location" htmlFor="st-loc" className="sm:col-span-2">
            <Input id="st-loc" value={form.location} onChange={set("location")} placeholder="Street address, town" />
          </Field>
          <Field label="Phone" htmlFor="st-phone">
            <Input id="st-phone" type="tel" value={form.phone} onChange={set("phone")} />
          </Field>
          <Field label="Email" htmlFor="st-email" error={errors.email}>
            <Input id="st-email" type="email" value={form.email} onChange={set("email")} aria-invalid={!!errors.email} />
          </Field>
          <Field label="Currency" htmlFor="st-cur" hint="Used for all prices and values.">
            <NativeSelect id="st-cur" value={form.currency} onChange={set("currency")}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Registration / VAT number" htmlFor="st-reg" hint="Optional">
            <Input id="st-reg" value={form.registrationNumber} onChange={set("registrationNumber")} />
          </Field>
        </div>
      </Section>
    </form>
  );
}

function useSettingsForm<K extends keyof StoreSettings>(keys: K[]) {
  const { settings, saveSettings } = useInventory();
  const pick = () => Object.fromEntries(keys.map((k) => [k, settings![k]])) as Pick<StoreSettings, K>;
  const [form, setForm] = useState(pick);
  const [saving, setSaving] = useState(false);
  const initial = pick();
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const save = async () => {
    setSaving(true);
    try {
      await saveSettings(form);
    } catch {
      /* toast shown */
    } finally {
      setSaving(false);
    }
  };
  return { form, setForm, saving, dirty, save, reset: () => setForm(initial) };
}

function InventorySection() {
  const { form, setForm, saving, dirty, save, reset } = useSettingsForm([
    "defaultMinStock",
    "defaultLeadTimeDays",
    "safetyStockDays",
    "orderCycleDays",
    "forecastWindowDays",
    "valuationMethod",
    "overstockDays",
  ]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const num = (k: "defaultMinStock" | "defaultLeadTimeDays" | "safetyStockDays" | "orderCycleDays" | "overstockDays") => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value === "" ? ("" as unknown as number) : Number(e.target.value) });

  const validate = () => {
    const e: Record<string, string> = {};
    const int = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
    if (!int(form.defaultMinStock, 0, 10000)) e.defaultMinStock = "Enter 0–10,000";
    if (!int(form.defaultLeadTimeDays, 0, 120)) e.defaultLeadTimeDays = "Enter 0–120 days";
    if (!int(form.safetyStockDays, 0, 60)) e.safetyStockDays = "Enter 0–60 days";
    if (!int(form.orderCycleDays, 1, 60)) e.orderCycleDays = "Enter 1–60 days";
    if (!int(form.overstockDays, 14, 365)) e.overstockDays = "Enter 14–365 days";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (validate()) save(); }}>
      <Section id="inventory" title="Inventory configuration" description="Defaults for new products and the rules the forecast engine uses." footer={<SaveBar dirty={dirty} saving={saving} onReset={() => { reset(); setErrors({}); }} />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Default minimum stock" htmlFor="inv-min" hint="Pre-filled on new products." error={errors.defaultMinStock}>
            <Input id="inv-min" type="number" min={0} value={form.defaultMinStock} onChange={num("defaultMinStock")} className="tabular" aria-invalid={!!errors.defaultMinStock} />
          </Field>
          <Field label="Usual delivery time (days)" htmlFor="inv-lead" hint="Days from ordering to delivery. Pre-filled on new products." error={errors.defaultLeadTimeDays}>
            <Input id="inv-lead" type="number" min={0} value={form.defaultLeadTimeDays} onChange={num("defaultLeadTimeDays")} className="tabular" aria-invalid={!!errors.defaultLeadTimeDays} />
          </Field>
          <Field label="Extra stock to keep (days of sales)" htmlFor="inv-safety" hint="A buffer in case sales are higher or a delivery is late." error={errors.safetyStockDays}>
            <Input id="inv-safety" type="number" min={0} value={form.safetyStockDays} onChange={num("safetyStockDays")} className="tabular" aria-invalid={!!errors.safetyStockDays} />
          </Field>
          <Field label="How often you order (days)" htmlFor="inv-cycle" hint="Suggested orders last until your next order arrives." error={errors.orderCycleDays}>
            <Input id="inv-cycle" type="number" min={1} value={form.orderCycleDays} onChange={num("orderCycleDays")} className="tabular" aria-invalid={!!errors.orderCycleDays} />
          </Field>
          <Field label="Sales history to use" htmlFor="inv-window" hint="How many recent days the forecasts look at.">
            <NativeSelect id="inv-window" value={form.forecastWindowDays} onChange={(e) => setForm({ ...form, forecastWindowDays: Number(e.target.value) })}>
              <option value={14}>Last 14 days (reacts fast)</option>
              <option value={28}>Last 28 days (recommended)</option>
              <option value={56}>Last 56 days (steadier)</option>
            </NativeSelect>
          </Field>
          <Field label="Stock valuation" htmlFor="inv-val" hint="How inventory value is calculated on the dashboard.">
            <NativeSelect id="inv-val" value={form.valuationMethod} onChange={(e) => setForm({ ...form, valuationMethod: e.target.value as "cost" | "retail" })}>
              <option value="cost">At cost price</option>
              <option value="retail">At selling price</option>
            </NativeSelect>
          </Field>
          <Field label="Overstock warning after (days)" htmlFor="inv-over" hint="Warn when stock would last longer than this." error={errors.overstockDays}>
            <Input id="inv-over" type="number" min={14} value={form.overstockDays} onChange={num("overstockDays")} className="tabular" aria-invalid={!!errors.overstockDays} />
          </Field>
        </div>
      </Section>
    </form>
  );
}

function NotificationsSection() {
  const { form, setForm, saving, dirty, save, reset } = useSettingsForm(["notifyCritical", "notifyPredictedStockout", "notifyLowStock"]);
  const rows = [
    { key: "notifyCritical", title: "Critical alerts", body: "Out of stock, or running out within 2 days." },
    { key: "notifyPredictedStockout", title: "Predicted stockouts", body: "Products that will run out before a new order can arrive." },
    { key: "notifyLowStock", title: "Low stock", body: "Products below their minimum stock level." },
  ] as const;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Section id="notifications" title="Notifications" description="Choose which alerts appear in the notification bell." footer={<SaveBar dirty={dirty} saving={saving} onReset={reset} />}>
        <ul className="-my-2 divide-y">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center justify-between gap-4 py-3">
              <label htmlFor={`nt-${r.key}`} className="cursor-pointer">
                <span className="block text-[13px] font-medium">{r.title}</span>
                <span className="block text-xs text-muted-foreground">{r.body}</span>
              </label>
              <Switch id={`nt-${r.key}`} checked={form[r.key]} onCheckedChange={(v) => setForm({ ...form, [r.key]: v })} />
            </li>
          ))}
        </ul>
        <p className="mt-4 rounded-md bg-muted/70 px-3 py-2 text-xs text-muted-foreground">
          All alerts are always listed on the Alerts page. Email and SMS delivery aren&apos;t set up yet.
        </p>
      </Section>
    </form>
  );
}

function AccountSection() {
  const { user } = useAuth();
  return user ? <CloudAccount /> : <LocalAccount />;
}

function ThemeField() {
  const { theme, setTheme } = useTheme();
  return (
    <Field label="Theme" htmlFor="ac-theme" hint="Saved on this device.">
      <NativeSelect id="ac-theme" value={theme ?? "light"} onChange={(e) => setTheme(e.target.value)}>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">Match system</option>
      </NativeSelect>
    </Field>
  );
}

/** Signed-in account: name, email, password, sign out. */
function CloudAccount() {
  const { user, updateName, changePassword, signOut } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(user?.name ?? "");
  const [nameError, setNameError] = useState<string>();
  const [savingName, setSavingName] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [savingPw, setSavingPw] = useState(false);

  return (
    <Section id="account" title="Account" description="Your sign-in details. Your shops and stock belong to this account.">
      <form
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setSavingName(true);
          try {
            await updateName(name);
            setNameError(undefined);
            toast.success("Name saved");
          } catch (err) {
            if (err instanceof ValidationError) setNameError(err.fields.name);
            else toast.error(err instanceof Error ? err.message : "Couldn't save");
          } finally {
            setSavingName(false);
          }
        }}
      >
        <Field label="Full name" htmlFor="ac-name" error={nameError}>
          <div className="flex gap-2">
            <Input id="ac-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={!!nameError} />
            <Button type="submit" variant="outline" disabled={name.trim() === user?.name} loading={savingName}>Save</Button>
          </div>
        </Field>
        <Field label="Email" htmlFor="ac-email" hint="Used to sign in.">
          <Input id="ac-email" value={user?.email ?? ""} readOnly disabled />
        </Field>
        <ThemeField />
      </form>

      <form
        noValidate
        className="mt-6 rounded-lg border p-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (next.length < 8) return setPwErrors({ newPassword: "Use at least 8 characters" });
          setSavingPw(true);
          setPwErrors({});
          try {
            await changePassword(current, next);
            setCurrent("");
            setNext("");
            toast.success("Password changed. Other devices have been signed out.");
          } catch (err) {
            if (err instanceof ValidationError) setPwErrors(err.fields);
            else toast.error(err instanceof Error ? err.message : "Couldn't change password");
          } finally {
            setSavingPw(false);
          }
        }}
      >
        <div className="mb-3 flex items-center gap-2">
          <KeyRound className="size-4 text-muted-foreground" />
          <p className="text-[13px] font-medium">Change password</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Current password" htmlFor="pw-current" error={pwErrors.currentPassword}>
            <Input id="pw-current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" aria-invalid={!!pwErrors.currentPassword} />
          </Field>
          <Field label="New password" htmlFor="pw-new" error={pwErrors.newPassword} hint="At least 8 characters.">
            <Input id="pw-new" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" aria-invalid={!!pwErrors.newPassword} />
          </Field>
        </div>
        <div className="mt-4 flex justify-end">
          <Button type="submit" size="sm" disabled={!current || !next} loading={savingPw}>Update password</Button>
        </div>
      </form>

      <div className="mt-6 flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-muted-foreground">Signed in as {user?.email}</p>
        <Button variant="outline" size="sm" onClick={() => void signOut()}>
          <LogOut /> Sign out
        </Button>
      </div>

      <div className="mt-6 rounded-lg border border-critical-border p-4">
        <p className="text-[13px] font-medium text-critical">Delete account</p>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Permanently deletes your account, all your shops, products, sales history and photos. Export a CSV first if you need a copy.
        </p>
        <Button variant="destructive-outline" size="sm" className="mt-3" onClick={() => setDeleting(true)}>
          <Trash2 /> Delete my account
        </Button>
      </div>
      <DeleteAccountDialog open={deleting} onOpenChange={setDeleting} />
    </Section>
  );
}

/** Asks for the password and a typed confirmation before deleting everything. */
function DeleteAccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { deleteAccount } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const ready = password.length > 0 && confirmText.trim().toUpperCase() === "DELETE";

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (busy) return;
        onOpenChange(o);
        if (!o) {
          setPassword("");
          setConfirmText("");
          setError(undefined);
        }
      }}
    >
      <DialogContent size="sm" title="Delete your account?" description="This can't be undone.">
        <form
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (!ready) return;
            setBusy(true);
            setError(undefined);
            try {
              await deleteAccount(password);
              toast.success("Your account and data have been deleted.");
            } catch (err) {
              setError(err instanceof ValidationError ? Object.values(err.fields)[0] : err instanceof Error ? err.message : "Couldn't delete the account");
              setBusy(false);
            }
          }}
        >
          <DialogBody className="space-y-4">
            <p className="text-[13px] text-muted-foreground">
              All your shops, products, sales history and photos will be permanently deleted, and you&apos;ll be signed out.
            </p>
            <Field label="Your password" htmlFor="del-password" error={error}>
              <Input id="del-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" aria-invalid={!!error} />
            </Field>
            <Field label='Type "DELETE" to confirm' htmlFor="del-confirm">
              <Input id="del-confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" variant="destructive" disabled={!ready} loading={busy}>Delete everything</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Browser-only mode: no accounts, just the owner's details for this store. */
function LocalAccount() {
  const { form, setForm, saving, dirty, save, reset } = useSettingsForm(["ownerName", "ownerEmail", "ownerPhone", "ownerRole"]);
  const [emailError, setEmailError] = useState<string>();
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (form.ownerEmail && !/^\S+@\S+\.\S+$/.test(form.ownerEmail)) return setEmailError("Enter a valid email");
        setEmailError(undefined);
        save();
      }}
    >
      <Section id="account" title="Account" description="Your details and preferences." footer={<SaveBar dirty={dirty} saving={saving} onReset={reset} />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="ac-name">
            <Input id="ac-name" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} autoComplete="name" />
          </Field>
          <Field label="Role" htmlFor="ac-role">
            <NativeSelect id="ac-role" value={form.ownerRole} onChange={(e) => setForm({ ...form, ownerRole: e.target.value })}>
              {["Owner", "Manager", "Staff"].map((r) => <option key={r}>{r}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Email" htmlFor="ac-email" error={emailError}>
            <Input id="ac-email" type="email" value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} autoComplete="email" aria-invalid={!!emailError} />
          </Field>
          <Field label="Phone" htmlFor="ac-phone">
            <Input id="ac-phone" type="tel" value={form.ownerPhone} onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })} autoComplete="tel" />
          </Field>
          <ThemeField />
        </div>
        <p className="mt-4 rounded-md bg-muted/70 px-3 py-2 text-xs text-muted-foreground">
          This copy of ShelfWatch runs in browser-only mode, without accounts. Data stays on this device.
        </p>
      </Section>
    </form>
  );
}

function DataSection() {
  const { backend, exportCsv, products, loadDemoData, clearInventory, store } = useInventory();
  const [confirm, setConfirm] = useState<"demo" | "clear" | null>(null);

  return (
    <Section id="data" title="Data & sync" description="Where your data lives, exports and resets.">
      <div className="flex items-start gap-3 rounded-lg border p-4">
        {backend === "cloudflare" ? <Cloud className="mt-0.5 size-4 text-primary" /> : <HardDrive className="mt-0.5 size-4 text-muted-foreground" />}
        <div className="min-w-0 flex-1 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium">{backend === "cloudflare" ? "Your ShelfWatch account" : "This browser only"}</p>
            <Badge tone={backend === "cloudflare" ? "success" : "neutral"} dot>{backend === "cloudflare" ? "Synced" : "Local"}</Badge>
          </div>
          <p className="mt-0.5 break-words text-muted-foreground">
            {backend === "cloudflare"
              ? "Your shops and stock are saved to your ShelfWatch account. Sign in on any phone or computer to see the same data."
              : "Data is kept in this browser's storage. Clearing browser data deletes it."}
          </p>
        </div>
        <Database className="mt-0.5 hidden size-4 text-subtle-foreground sm:block" />
      </div>

      <ul className="mt-4 divide-y rounded-lg border">
        <li className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-[13px]">
            <p className="font-medium">Export inventory</p>
            <p className="text-muted-foreground">CSV with prices, stock levels and forecasts for {store?.name}.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => exportCsv()} disabled={products.length === 0}><Download /> Export CSV</Button>
        </li>
        <li className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-[13px]">
            <p className="font-medium">Load demo data</p>
            <p className="text-muted-foreground">Replace this store&apos;s products with a sample shop and 60 days of sales.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setConfirm("demo")}><RefreshCw /> Load demo</Button>
        </li>
        <li className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-[13px]">
            <p className="font-medium text-critical">Clear inventory</p>
            <p className="text-muted-foreground">Delete every product, sale and stock movement in this store.</p>
          </div>
          <Button variant="destructive-outline" size="sm" onClick={() => setConfirm("clear")} disabled={products.length === 0}><Trash2 /> Clear inventory</Button>
        </li>
      </ul>

      <ConfirmDialog
        open={confirm === "demo"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Replace with demo data?"
        description={`All ${products.length} products and their history in ${store?.name} will be replaced with sample data. This can't be undone.`}
        confirmLabel="Load demo data"
        onConfirm={loadDemoData}
      />
      <ConfirmDialog
        open={confirm === "clear"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Clear all inventory?"
        description={`This permanently deletes ${products.length} products and all sales and stock history in ${store?.name}. Export a CSV first if you need a copy.`}
        confirmLabel="Delete everything"
        onConfirm={clearInventory}
      />
    </Section>
  );
}
