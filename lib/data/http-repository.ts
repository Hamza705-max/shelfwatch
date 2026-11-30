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
import { ValidationError, type ProductChange } from "@/lib/domain";
import type { InventoryRepository } from "./repository";

export const API_TOKEN_KEY = "shelfwatch:apiToken";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = "ApiError";
  }
}

/** Talks to the ShelfWatch Cloudflare Worker (see /worker). */
export class HttpRepository implements InventoryRepository {
  readonly kind = "cloudflare" as const;

  constructor(private baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { "content-type": "application/json" };
    const token = typeof window !== "undefined" ? localStorage.getItem(API_TOKEN_KEY) : null;
    if (token) headers.authorization = `Bearer ${token}`;
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError("Can't reach the ShelfWatch server. Check your connection.", 0);
    }
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      fields?: Record<string, string>;
    } & T;
    if (!res.ok) {
      if (res.status === 400 && data.fields) throw new ValidationError(data.fields);
      if (res.status === 401) throw new ApiError("This browser needs a valid access token to reach your data.", 401);
      throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
    }
    return data as T;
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
    return this.request<ProductChange>(
      "PUT",
      `${this.s(storeId)}/products/${encodeURIComponent(id)}`,
      input
    );
  }
  async deleteProducts(storeId: string, ids: string[]) {
    await this.request("POST", `${this.s(storeId)}/products/delete`, { ids });
  }
  recordMovement(storeId: string, input: MovementInput) {
    return this.request<ProductChange>("POST", `${this.s(storeId)}/movements`, input);
  }
  setAlertState(storeId: string, key: string, status: AlertStatus, quantityAtAction: number) {
    return this.request<AlertState>(
      "PUT",
      `${this.s(storeId)}/alerts/${encodeURIComponent(key)}`,
      { status, quantityAtAction }
    );
  }
  saveSettings(storeId: string, settings: StoreSettings) {
    return this.request<StoreSettings>("PUT", `${this.s(storeId)}/settings`, settings);
  }
  async loadDemoData(storeId: string) {
    await this.request("POST", `${this.s(storeId)}/demo`);
  }
  async clearInventory(storeId: string) {
    await this.request("POST", `${this.s(storeId)}/clear`);
  }
}
