import { HttpRepository } from "./http-repository";
import { LocalRepository } from "./local-repository";
import type { InventoryRepository } from "./repository";

/**
 * "cloudflare": accounts + data on the ShelfWatch Worker (same origin, or
 *   NEXT_PUBLIC_API_URL if the API lives elsewhere).
 * anything else: no accounts, data kept in this browser (demo / offline).
 */
export const BACKEND: "cloudflare" | "local" =
  process.env.NEXT_PUBLIC_BACKEND === "cloudflare" ? "cloudflare" : "local";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

let instance: InventoryRepository | null = null;

export function getRepository(): InventoryRepository {
  if (!instance) {
    instance = BACKEND === "cloudflare" ? new HttpRepository(API_BASE) : new LocalRepository();
  }
  return instance;
}

export type { InventoryRepository } from "./repository";
