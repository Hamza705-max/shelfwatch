import type {
  AlertState,
  AlertStatus,
  MovementInput,
  ProductInput,
  Snapshot,
  Store,
  StoreInput,
  StoreSettings,
} from "@/types";
import { ValidationError, type BatchChange, type BatchInput, type ProductChange } from "@/lib/domain";
import type { InventoryRepository } from "./repository";

/** Fired on window when the server says the session is missing or expired. */
export const UNAUTHORIZED_EVENT = "shelfwatch:unauthorized";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * JSON request to the ShelfWatch API. The API is served from the same origin
 * as the app, so the session cookie is sent automatically.
 */
export async function apiRequest<T>(baseUrl: string, method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach ShelfWatch. Check your internet connection and try again.", 0);
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> } & T;
  if (!res.ok) {
    if (res.status === 400 && data.fields) throw new ValidationError(data.fields);
    if (res.status === 401) {
      if (typeof window !== "undefined") window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      throw new ApiError("Your session has ended. Please sign in again.", 401);
    }
    throw new ApiError(data.error ?? `Something went wrong (${res.status})`, res.status);
  }
  return data as T;
}

/** Talks to the ShelfWatch Cloudflare Worker (see /worker). */
export class HttpRepository implements InventoryRepository {
  readonly kind = "cloudflare" as const;

  constructor(private baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  private request<T>(method: string, path: string, body?: unknown): Promise<T> {
    return apiRequest<T>(this.baseUrl, method, path, body);
  }

  private s(storeId: string) {
    return `/api/stores/${encodeURIComponent(storeId)}`;
  }

  listStores() {
    return this.request<Store[]>("GET", "/api/stores");
  }
  createStore(input: StoreInput) {
    return this.request<Store>("POST", "/api/stores", input);
  }
  updateStore(id: string, input: StoreInput) {
    return this.request<Store>("PUT", this.s(id), input);
  }
  loadSnapshot(storeId: string) {
    return this.request<Snapshot>("GET", `${this.s(storeId)}/snapshot`);
  }
  createProduct(storeId: string, input: ProductInput) {
    return this.request<ProductChange>("POST", `${this.s(storeId)}/products`, input);
  }
  updateProduct(storeId: string, id: string, input: ProductInput) {
    return this.request<ProductChange>("PUT", `${this.s(storeId)}/products/${encodeURIComponent(id)}`, input);
  }
  async deleteProducts(storeId: string, ids: string[]) {
    await this.request("POST", `${this.s(storeId)}/products/delete`, { ids });
  }
  recordMovement(storeId: string, input: MovementInput) {
    return this.request<ProductChange>("POST", `${this.s(storeId)}/movements`, input);
  }
  setAlertState(storeId: string, key: string, status: AlertStatus, quantityAtAction: number) {
    return this.request<AlertState>("PUT", `${this.s(storeId)}/alerts/${encodeURIComponent(key)}`, { status, quantityAtAction });
  }
  saveSettings(storeId: string, settings: StoreSettings) {
    return this.request<StoreSettings>("PUT", `${this.s(storeId)}/settings`, settings);
  }
  async loadDemoData(storeId: string) {
    await this.request("POST", `${this.s(storeId)}/demo`);
  }
  recordBatch(storeId: string, input: BatchInput) {
    return this.request<BatchChange>("POST", `${this.s(storeId)}/movements/batch`, input);
  }
  importProducts(storeId: string, rows: ProductInput[]) {
    return this.request<{ imported: number }>("POST", `${this.s(storeId)}/products/import`, { products: rows });
  }

  async uploadImage(storeId: string, photo: Blob) {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${this.s(storeId)}/images`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": photo.type || "image/jpeg" },
        body: photo,
      });
    } catch {
      throw new ApiError("Couldn't upload the photo. Check your connection and try again.", 0);
    }
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string; fields?: Record<string, string> };
    if (!res.ok || !data.url) {
      if (res.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      throw new ApiError(data.fields?.imageUrl ?? data.error ?? "Couldn't upload the photo", res.status);
    }
    return data.url;
  }

  async importImage(storeId: string, url: string) {
    const { url: stored } = await this.request<{ url: string }>("POST", `${this.s(storeId)}/images/import`, { url });
    return stored;
  }

  async clearInventory(storeId: string) {
    await this.request("POST", `${this.s(storeId)}/clear`);
  }
}
