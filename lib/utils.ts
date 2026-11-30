import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { CurrencyCode } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const LOCALE: Record<CurrencyCode, string> = {
  ZAR: "en-ZA",
  USD: "en-US",
  EUR: "en-IE",
  GBP: "en-GB",
  KES: "en-KE",
  NGN: "en-NG",
  BWP: "en-BW",
};

const fmtCache = new Map<string, Intl.NumberFormat>();

export function formatMoney(
  amount: number,
  currency: CurrencyCode = "ZAR",
  opts: { compact?: boolean; decimals?: boolean } = {}
): string {
  const key = `${currency}:${opts.compact}:${opts.decimals}`;
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE[currency] ?? "en-ZA", {
      style: "currency",
      currency,
      notation: opts.compact ? "compact" : "standard",
      maximumFractionDigits: opts.compact ? 1 : opts.decimals === false ? 0 : 2,
      minimumFractionDigits: opts.compact || opts.decimals === false ? 0 : 2,
    });
    fmtCache.set(key, f);
  }
  return f.format(amount);
}

export function formatNumber(n: number, decimals = 0): string {
  return new Intl.NumberFormat("en-ZA", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: 0,
  }).format(n);
}

export function formatPercent(n: number, signed = false): string {
  const v = Math.round(n * 1000) / 10;
  return `${signed && v > 0 ? "+" : ""}${v}%`;
}

export function formatDate(d: string | Date, withYear = false): string {
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    year: withYear ? "numeric" : undefined,
  }).format(new Date(d));
}

export function formatDateTime(d: string | Date): string {
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

export function formatRelativeTime(iso: string, now = Date.now()): string {
  const diff = now - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d ago`;
  return formatDate(iso);
}

export function formatDays(days: number | null): string {
  if (days === null) return "—";
  if (days <= 0) return "Out";
  if (days < 1) return "< 1 day";
  const r = days < 10 ? Math.round(days * 10) / 10 : Math.round(days);
  return `${r} day${r === 1 ? "" : "s"}`;
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?"
  );
}
