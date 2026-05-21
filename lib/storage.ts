import type { Activity, AppSettings, Product } from "@/types";
import { DEFAULT_LOW_STOCK_THRESHOLD, STORAGE_KEYS } from "./constants";

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const defaultSettings: AppSettings = {
  defaultLowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
  onboardingComplete: false,
};

export function getProducts(): Product[] {
  if (typeof window === "undefined") return [];
  return safeParse(
    localStorage.getItem(STORAGE_KEYS.products),
    [] as Product[]
  );
}

export function saveProducts(products: Product[]): void {
  localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(products));
}

export function getActivities(): Activity[] {
  if (typeof window === "undefined") return [];
  return safeParse(
    localStorage.getItem(STORAGE_KEYS.activities),
    [] as Activity[]
  );
}

export function saveActivities(activities: Activity[]): void {
  const trimmed = activities.slice(0, 100);
  localStorage.setItem(STORAGE_KEYS.activities, JSON.stringify(trimmed));
}

export function addActivity(activity: Omit<Activity, "id" | "timestamp">): void {
  const activities = getActivities();
  const entry: Activity = {
    ...activity,
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
  };
  saveActivities([entry, ...activities]);
}

export function getSettings(): AppSettings {
  if (typeof window === "undefined") return defaultSettings;
  return { ...defaultSettings, ...safeParse(localStorage.getItem(STORAGE_KEYS.settings), defaultSettings) };
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export function isSeeded(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(STORAGE_KEYS.seeded) === "true";
}

export function markSeeded(): void {
  localStorage.setItem(STORAGE_KEYS.seeded, "true");
}

export function clearAllData(): void {
  Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
}
