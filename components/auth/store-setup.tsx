"use client";

import { useState } from "react";
import { useAuth } from "@/context/auth-context";
import { useInventory } from "@/context/inventory-context";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { ValidationError } from "@/lib/domain";
import { CURRENCIES, type CurrencyCode } from "@/types";
import { AuthLayout } from "./auth-layout";

const BUSINESS_TYPES = ["Spaza shop", "Convenience store", "Mini-market", "Tuck shop", "Kiosk", "Pharmacy", "Hardware store", "Other retail"];

/** First-run screen after sign-up: the account's first shop. */
export function StoreSetup() {
  const { user, signOut } = useAuth();
  const { setupFirstStore } = useInventory();
  const [name, setName] = useState("");
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("ZAR");
  const [withDemo, setWithDemo] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrors({ name: "Enter your shop's name" });
      document.getElementById("setup-name")?.focus();
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await setupFirstStore(
        { name: name.trim(), businessType, location, phone, email: user?.email ?? "", currency, registrationNumber: "" },
        withDemo
      );
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fields);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <p className="text-xs font-medium uppercase tracking-wider text-primary">Step 2 of 2</p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">Set up your shop</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {user?.name ? `Hi ${user.name.split(" ")[0]}. ` : ""}Tell us about your shop. You can change this later in Settings.
      </p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        <Field label="Shop name" htmlFor="setup-name" error={errors.name} required>
          <Input id="setup-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Thandi's Corner Shop" autoFocus aria-invalid={!!errors.name} />
        </Field>
        <Field label="Type of business" htmlFor="setup-type">
          <NativeSelect id="setup-type" value={businessType} onChange={(e) => setBusinessType(e.target.value)}>
            {BUSINESS_TYPES.map((t) => <option key={t}>{t}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Location" htmlFor="setup-location" hint="Optional">
          <Input id="setup-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Street, town" autoComplete="street-address" />
        </Field>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field label="Phone" htmlFor="setup-phone" hint="Optional">
            <Input id="setup-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
          </Field>
          <Field label="Currency" htmlFor="setup-currency">
            <NativeSelect id="setup-currency" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </NativeSelect>
          </Field>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3">
          <input type="checkbox" checked={withDemo} onChange={(e) => setWithDemo(e.target.checked)} className="mt-0.5 size-4" />
          <span className="text-[13px]">
            <span className="block font-medium">Add sample products</span>
            <span className="block text-muted-foreground">
              Fill the shop with example stock and 60 days of sales so you can see forecasts straight away. You can clear it later in Settings.
            </span>
          </span>
        </label>

        <Button type="submit" className="w-full" size="lg" loading={busy}>
          Open my shop
        </Button>
      </form>

      <p className="mt-6 text-center text-[13px] text-muted-foreground">
        Signed in as {user?.email}.{" "}
        <button onClick={() => void signOut()} className="font-medium text-primary hover:underline">Sign out</button>
      </p>
    </AuthLayout>
  );
}
