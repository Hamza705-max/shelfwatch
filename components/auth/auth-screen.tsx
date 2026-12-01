"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { HAS_ACCOUNT_KEY, useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ValidationError } from "@/lib/domain";
import { AuthLayout } from "./auth-layout";

type Mode = "signin" | "signup";

export function AuthScreen() {
  const { signIn, signUp } = useAuth();
  // Returning visitors see "Sign in" first; new ones see "Create account".
  const [mode, setMode] = useState<Mode>(() =>
    typeof window !== "undefined" && localStorage.getItem(HAS_ACCOUNT_KEY) ? "signin" : "signup"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const switchMode = (m: Mode) => {
    setMode(m);
    setErrors({});
    setFormError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (mode === "signup" && !name.trim()) local.name = "Enter your name";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) local.email = "Enter a valid email address";
    if (mode === "signup" && password.length < 8) local.password = "Use at least 8 characters";
    if (mode === "signin" && !password) local.password = "Enter your password";
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length) {
      document.getElementById(`auth-${Object.keys(local)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") await signUp({ name: name.trim(), email: email.trim(), password });
      else await signIn({ email: email.trim(), password });
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fields);
      else setFormError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const inv = (k: string) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `auth-${k}-error` : undefined });

  return (
    <AuthLayout>
      <h1 className="text-xl font-semibold tracking-tight">
        {mode === "signup" ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {mode === "signup" ? "Free to start. Set up your shop in under a minute." : "Sign in to manage your shop."}
      </p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {mode === "signup" && (
          <Field label="Your name" htmlFor="auth-name" error={errors.name}>
            <Input id="auth-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" autoFocus {...inv("name")} />
          </Field>
        )}
        <Field label="Email" htmlFor="auth-email" error={errors.email}>
          <Input
            id="auth-email"
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            autoFocus={mode === "signin"}
            {...inv("email")}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="auth-password"
          error={errors.password}
          hint={mode === "signup" ? "At least 8 characters." : undefined}
        >
          <div className="relative">
            <Input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              className="pr-10"
              {...inv("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>

        {formError && (
          <p role="alert" className="rounded-md border border-critical-border bg-critical-soft px-3 py-2 text-[13px] text-critical">
            {formError}
          </p>
        )}

        <Button type="submit" className="w-full" size="lg" loading={busy}>
          {mode === "signup" ? "Create account" : "Sign in"}
        </Button>
        {mode === "signup" && (
          <p className="text-center text-xs text-muted-foreground">
            By creating an account you agree to the{" "}
            <a href="/terms" className="underline underline-offset-2 hover:text-foreground">Terms</a> and{" "}
            <a href="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy policy</a>.
          </p>
        )}
        {mode === "signin" && (
          <p className="text-center text-xs text-muted-foreground">
            Forgot your password? Email reset isn&apos;t available yet. If you&apos;re signed in on another device, you can change it in Settings → Account.
          </p>
        )}
      </form>

      <p className="mt-6 text-center text-[13px] text-muted-foreground">
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <button onClick={() => switchMode("signin")} className="font-medium text-primary hover:underline">Sign in</button>
          </>
        ) : (
          <>
            New to ShelfWatch?{" "}
            <button onClick={() => switchMode("signup")} className="font-medium text-primary hover:underline">Create an account</button>
          </>
        )}
      </p>
    </AuthLayout>
  );
}
