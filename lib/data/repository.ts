/**
 * The single data-access contract for the app. The UI only talks to this
 * interface; swap implementations without touching pages.
 *
 *  - LocalRepository: browser storage, works offline / as a demo.
 *  - HttpRepository:  Cloudflare Worker + D1 (set NEXT_PUBLIC_API_URL).
 */

import type {
  AlertState,
  AlertStatus,
  MovementInput,
  Product,
  ProductInput,
  Snapshot,
  Store,
  StoreInput,
  StoreSettings,
} from "@/types";
import type { BatchChange, BatchInput, ProductChange } from "@/lib/domain";

export interface InventoryRepository {
  readonly kind: "local" | "cloudflare";
  listStores(): Promise<Store[]>;
  createStore(input: StoreInput): Promise<Store>;
  updateStore(id: string, input: StoreInput): Promise<Store>;
  loadSnapshot(storeId: string): Promise<Snapshot>;
  createProduct(storeId: string, input: ProductInput): Promise<ProductChange>;
  updateProduct(storeId: string, id: string, input: ProductInput): Promise<ProductChange>;
  deleteProducts(storeId: string, ids: string[]): Promise<void>;
  recordMovement(storeId: string, input: MovementInput): Promise<ProductChange>;
  /** Several sales or deliveries at once; all succeed or none do. */
  recordBatch(storeId: string, input: BatchInput): Promise<BatchChange>;
  /** Add many products at once; all valid or none are added. */
  importProducts(storeId: string, rows: ProductInput[]): Promise<{ imported: number }>;
  setAlertState(
    storeId: string,
    key: string,
    status: AlertStatus,
    quantityAtAction: number
  ): Promise<AlertState>;
  saveSettings(storeId: string, settings: StoreSettings): Promise<StoreSettings>;
  loadDemoData(storeId: string): Promise<void>;
  clearInventory(storeId: string): Promise<void>;
  /** Save a (already resized) product photo; returns the URL to store on the product. */
  uploadImage(storeId: string, photo: Blob): Promise<string>;
  /** Copy a product-database photo into the shop's storage; returns the URL to use. */
  importImage(storeId: string, url: string): Promise<string>;
}

export type { Product };
