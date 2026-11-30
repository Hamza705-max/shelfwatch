import { HttpRepository } from "./http-repository";
import { LocalRepository } from "./local-repository";
import type { InventoryRepository } from "./repository";

let instance: InventoryRepository | null = null;

/**
 * Cloudflare backend when NEXT_PUBLIC_API_URL is set at build time,
 * browser storage otherwise.
 */
export function getRepository(): InventoryRepository {
  if (!instance) {
    const url = process.env.NEXT_PUBLIC_API_URL;
    instance = url ? new HttpRepository(url) : new LocalRepository();
  }
  return instance;
}

export type { InventoryRepository } from "./repository";
