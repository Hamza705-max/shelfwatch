/**
 * ShelfWatch API: a Cloudflare Worker backed by a D1 database.
 *
 * Business rules (validation, stock movements, demo data) come from the same
 * modules the web app uses (lib/domain.ts, lib/seed.ts), so the browser and
 * the server can never disagree about how a sale or restock works.
 *
 * Routes (all JSON):
 *   GET  /api/health
 *   POST /api/auth/signup | login | logout | password   GET/PUT /api/auth/me
 *   GET  /api/stores                       POST /api/stores
 *   PUT  /api/stores/:sid                  GET  /api/stores/:sid/snapshot
 *   POST /api/stores/:sid/products         PUT  /api/stores/:sid/products/:id
 *   POST /api/stores/:sid/products/delete  POST /api/stores/:sid/movements
 *   PUT  /api/stores/:sid/alerts/:key      PUT  /api/stores/:sid/settings
 *   POST /api/stores/:sid/demo             POST /api/stores/:sid/clear
 *   POST /api/stores/:sid/images (raw photo)   GET /api/images/:id
 *   POST /api/stores/:sid/movements/batch      POST /api/stores/:sid/products/import
 */

import {
  ValidationError,
  applyMovement,
  applyBatch,
  prepareImport,
  type BatchInput,
  createProduct,
  defaultSettings,
  makeActivity,
  makeStore,
  storedImageId,
  uid,
  updateProduct,
  validateStore,
  type ProductChange,
} from "../../lib/domain";
import { generateDemoData } from "../../lib/seed";
import { IMPORTABLE_IMAGE_HOSTS } from "../../lib/barcode-lookup";
import type {
  Activity,
  AlertState,
  MovementInput,
  Product,
  ProductInput,
  StockMovement,
  Store,
  StoreInput,
  StoreSettings,
} from "../../types";
import { COLUMN_MIGRATIONS, POST_MIGRATION, SCHEMA } from "./schema";
import {
  AuthError,
  changePassword,
  clearCookie,
  currentUser,
  passwordMatches,
  requireUser,
  sessionCookie,
  signIn,
  signOut,
  signUp,
  updateName,
  type User,
} from "./auth";

/* ---------- Minimal D1 typings (avoids a build-time dependency) ---------- */
interface D1Result<T = unknown> {
  results: T[];
  meta: { changes?: number };
}
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}
interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

export interface Env {
  DB: D1Database;
}

const HISTORY_DAYS = 180;
const ACTIVITY_LIMIT = 200;
const MAX_BODY_BYTES = 64 * 1024;
// 500 products × ~1 KB each.
const MAX_IMPORT_BODY_BYTES = 600 * 1024;
const MAX_IMAGE_BYTES = 1024 * 1024;
// Fair-use limits: generous for a real shop, but stop one account filling the database.
const MAX_STORES_PER_USER = 10;
const MAX_PRODUCTS_PER_STORE = 5000;
const MAX_PHOTOS_PER_STORE = 5000;
const MAX_PHOTO_UPLOADS_PER_HOUR = 200;

/** The visitor's IP as Cloudflare reports it ("local" in development). */
function clientIp(req: Request): string {
  return req.headers.get("cf-connecting-ip") ?? "local";
}

/**
 * Sliding-window limit stored in D1: at most `max` events per `key` within
 * `windowMs`. Throws a friendly 429 when exceeded.
 */
async function rateLimit(db: D1Database, key: string, max: number, windowMs: number, message: string): Promise<void> {
  const now = Date.now();
  const since = new Date(now - windowMs).toISOString();
  const row = await db
    .prepare(`SELECT COUNT(*) AS n FROM rate_limits WHERE key = ? AND created_at > ?`)
    .bind(key, since)
    .first<{ n: number }>();
  if ((row?.n ?? 0) >= max) throw new HttpError(429, message);
  const stmts = [db.prepare(`INSERT INTO rate_limits (key, created_at) VALUES (?, ?)`).bind(key, new Date(now).toISOString())];
  // Occasionally clear out entries older than a day.
  if (Math.random() < 0.02) {
    const dayAgo = new Date(now - 86_400_000).toISOString();
    stmts.push(db.prepare(`DELETE FROM rate_limits WHERE created_at < ?`).bind(dayAgo));
    stmts.push(db.prepare(`DELETE FROM login_attempts WHERE created_at < ?`).bind(dayAgo));
    stmts.push(db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).bind(new Date(now).toISOString()));
  }
  await db.batch(stmts);
}

async function capCount(db: D1Database, sql: string, args: unknown[], max: number, message: string): Promise<void> {
  const row = await db.prepare(sql).bind(...args).first<{ n: number }>();
  if ((row?.n ?? 0) >= max) throw new HttpError(409, message);
}

async function photoLimits(db: D1Database, userId: string, storeId: string): Promise<void> {
  await capCount(db, `SELECT COUNT(*) AS n FROM images WHERE store_id = ?`, [storeId], MAX_PHOTOS_PER_STORE, "This shop has reached its photo limit.");
  await rateLimit(db, `photo:${userId}`, MAX_PHOTO_UPLOADS_PER_HOUR, 60 * 60_000, "Too many photos uploaded in the last hour. Try again later.");
}

/** Delete the account and everything in its shops. Needs the current password. */
async function deleteAccount(db: D1Database, user: User, body: { password?: unknown }): Promise<void> {
  if (!(await passwordMatches(db, user.id, String(body.password ?? "")))) {
    throw new ValidationError({ password: "Password is incorrect" });
  }
  const owned = `(SELECT id FROM stores WHERE owner_id = ?)`;
  await db.batch([
    ...["images", "movements", "activities", "alert_states", "store_settings", "products"].map((t) =>
      db.prepare(`DELETE FROM ${t} WHERE store_id IN ${owned}`).bind(user.id)
    ),
    db.prepare(`DELETE FROM stores WHERE owner_id = ?`).bind(user.id),
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(user.id),
    db.prepare(`DELETE FROM login_attempts WHERE email = ?`).bind(user.email),
    db.prepare(`DELETE FROM users WHERE id = ?`).bind(user.id),
  ]);
}

/** Security headers added to every API response. */
const API_SECURITY_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
};
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Check the file's magic bytes match its declared type. */
function looksLikeImage(b: Uint8Array, type: string): boolean {
  if (type === "image/jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (type === "image/png") return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (type === "image/webp")
    return b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
  return false;
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/* ---------------------------- Schema bootstrap ---------------------------- */
let schemaReady: Promise<void> | null = null;
function ensureSchema(db: D1Database): Promise<void> {
  if (!schemaReady) {
    const prep = (sql: string) =>
      sql.split(";").map((s) => s.trim()).filter(Boolean).map((s) => db.prepare(s));
    schemaReady = (async () => {
      await db.batch(prep(SCHEMA));
      for (const m of COLUMN_MIGRATIONS) {
        try {
          await db.prepare(m).run();
        } catch (e) {
          if (!String((e as Error).message).includes("duplicate column")) throw e;
        }
      }
      await db.batch(POST_MIGRATION.map((m) => db.prepare(m)));
    })().then(
      () => undefined,
      (e) => {
        schemaReady = null;
        throw e;
      }
    );
  }
  return schemaReady;
}

/* ------------------------------ Row mappers ------------------------------ */
type Row = Record<string, unknown>;
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const n = (v: unknown) => Number(v ?? 0);

const toStore = (r: Row): Store => ({
  id: s(r.id),
  name: s(r.name),
  location: s(r.location),
  phone: s(r.phone),
  email: s(r.email),
  currency: s(r.currency) as Store["currency"],
  businessType: s(r.business_type),
  registrationNumber: s(r.registration_number),
  createdAt: s(r.created_at),
});

const toProduct = (r: Row): Product => ({
  id: s(r.id),
  storeId: s(r.store_id),
  name: s(r.name),
  sku: s(r.sku),
  category: s(r.category) as Product["category"],
  description: s(r.description),
  costPrice: n(r.cost_price),
  sellingPrice: n(r.selling_price),
  quantity: n(r.quantity),
  minStock: n(r.min_stock),
  supplier: s(r.supplier),
  leadTimeDays: n(r.lead_time_days),
  expectedDailySales: n(r.expected_daily_sales),
  imageUrl: s(r.image_url),
  createdAt: s(r.created_at),
  updatedAt: s(r.updated_at),
});

const toMovement = (r: Row): StockMovement => ({
  id: s(r.id),
  storeId: s(r.store_id),
  productId: s(r.product_id),
  type: s(r.type) as StockMovement["type"],
  quantity: n(r.quantity),
  unitPrice: n(r.unit_price),
  note: s(r.note),
  createdAt: s(r.created_at),
});

const toActivity = (r: Row): Activity => ({
  id: s(r.id),
  storeId: s(r.store_id),
  type: s(r.type) as Activity["type"],
  productId: r.product_id === null ? null : s(r.product_id),
  productName: s(r.product_name),
  message: s(r.message),
  createdAt: s(r.created_at),
});

const toAlertState = (r: Row): AlertState => ({
  key: s(r.key),
  storeId: s(r.store_id),
  status: s(r.status) as AlertState["status"],
  quantityAtAction: n(r.quantity_at_action),
  createdAt: s(r.created_at),
});

/* ------------------------------ Statements ------------------------------ */
function insertProduct(db: D1Database, p: Product) {
  return db
    .prepare(
      `INSERT INTO products (id, store_id, name, sku, category, description, cost_price, selling_price, quantity, min_stock, supplier, lead_time_days, expected_daily_sales, image_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(p.id, p.storeId, p.name, p.sku, p.category, p.description, p.costPrice, p.sellingPrice, p.quantity, p.minStock, p.supplier, p.leadTimeDays, p.expectedDailySales, p.imageUrl, p.createdAt, p.updatedAt);
}

function insertMovement(db: D1Database, m: StockMovement) {
  return db
    .prepare(
      `INSERT INTO movements (id, store_id, product_id, type, quantity, unit_price, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(m.id, m.storeId, m.productId, m.type, m.quantity, m.unitPrice, m.note, m.createdAt);
}

function insertActivity(db: D1Database, a: Activity) {
  return db
    .prepare(
      `INSERT INTO activities (id, store_id, type, product_id, product_name, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(a.id, a.storeId, a.type, a.productId, a.productName, a.message, a.createdAt);
}

/** Insert many rows in a single statement via json_each (keeps query count low). */
function bulkInsert(db: D1Database, table: "products" | "movements" | "activities", rows: Row[]) {
  const cols: Record<typeof table, string[]> = {
    products: ["id", "store_id", "name", "sku", "category", "description", "cost_price", "selling_price", "quantity", "min_stock", "supplier", "lead_time_days", "expected_daily_sales", "image_url", "created_at", "updated_at"],
    movements: ["id", "store_id", "product_id", "type", "quantity", "unit_price", "note", "created_at"],
    activities: ["id", "store_id", "type", "product_id", "product_name", "message", "created_at"],
  };
  const c = cols[table];
  return db
    .prepare(
      `INSERT INTO ${table} (${c.join(", ")}) SELECT ${c.map((k) => `json_extract(value, '$.${k}')`).join(", ")} FROM json_each(?)`
    )
    .bind(JSON.stringify(rows));
}

const productRow = (p: Product): Row => ({
  id: p.id, store_id: p.storeId, name: p.name, sku: p.sku, category: p.category, description: p.description,
  cost_price: p.costPrice, selling_price: p.sellingPrice, quantity: p.quantity, min_stock: p.minStock,
  supplier: p.supplier, lead_time_days: p.leadTimeDays, expected_daily_sales: p.expectedDailySales,
  image_url: p.imageUrl, created_at: p.createdAt, updated_at: p.updatedAt,
});
const movementRow = (m: StockMovement): Row => ({
  id: m.id, store_id: m.storeId, product_id: m.productId, type: m.type, quantity: m.quantity,
  unit_price: m.unitPrice, note: m.note, created_at: m.createdAt,
});
const activityRow = (a: Activity): Row => ({
  id: a.id, store_id: a.storeId, type: a.type, product_id: a.productId, product_name: a.productName,
  message: a.message, created_at: a.createdAt,
});

/* ------------------------------- Queries ------------------------------- */
/** A store the signed-in user owns. Other users' stores look like they don't exist. */
async function getStore(db: D1Database, id: string, user: User): Promise<Store> {
  const row = await db.prepare(`SELECT * FROM stores WHERE id = ? AND owner_id = ?`).bind(id, user.id).first<Row>();
  if (!row) throw new HttpError(404, "Store not found");
  return toStore(row);
}

async function getSettings(db: D1Database, storeId: string): Promise<StoreSettings> {
  const row = await db.prepare(`SELECT data FROM store_settings WHERE store_id = ?`).bind(storeId).first<Row>();
  const saved = row ? (JSON.parse(s(row.data)) as Partial<StoreSettings>) : {};
  return { ...defaultSettings(storeId), ...saved, storeId };
}

async function listProducts(db: D1Database, storeId: string): Promise<Product[]> {
  const { results } = await db.prepare(`SELECT * FROM products WHERE store_id = ? ORDER BY name`).bind(storeId).all<Row>();
  return results.map(toProduct);
}

async function getProduct(db: D1Database, storeId: string, id: string): Promise<Product> {
  const row = await db.prepare(`SELECT * FROM products WHERE store_id = ? AND id = ?`).bind(storeId, id).first<Row>();
  if (!row) throw new HttpError(404, "Product not found");
  return toProduct(row);
}

function settingsStatement(db: D1Database, settings: StoreSettings) {
  return db
    .prepare(`INSERT INTO store_settings (store_id, data) VALUES (?, ?) ON CONFLICT(store_id) DO UPDATE SET data = excluded.data`)
    .bind(settings.storeId, JSON.stringify(settings));
}

function wipeStatements(db: D1Database, storeId: string) {
  return ["movements", "activities", "alert_states", "images", "products"].map((t) =>
    db.prepare(`DELETE FROM ${t} WHERE store_id = ?`).bind(storeId)
  );
}

function demoStatements(db: D1Database, storeId: string) {
  const demo = generateDemoData(storeId);
  return [
    bulkInsert(db, "products", demo.products.map(productRow)),
    bulkInsert(db, "movements", demo.movements.map(movementRow)),
    bulkInsert(db, "activities", demo.activities.map(activityRow)),
  ];
}

/** Persist a ProductChange atomically. `delta` updates stock in SQL so concurrent sales can't overwrite each other. */
async function commitChange(
  db: D1Database,
  change: ProductChange,
  mode: "insert" | "update" | "movement"
): Promise<ProductChange> {
  const stmts: D1PreparedStatement[] = [];
  const p = change.product;
  if (mode === "insert") {
    stmts.push(insertProduct(db, p));
  } else if (mode === "update") {
    stmts.push(
      db
        .prepare(
          `UPDATE products SET name = ?, sku = ?, category = ?, description = ?, cost_price = ?, selling_price = ?, quantity = quantity + ?, min_stock = ?, supplier = ?, lead_time_days = ?, expected_daily_sales = ?, image_url = ?, updated_at = ? WHERE id = ? AND store_id = ?`
        )
        .bind(p.name, p.sku, p.category, p.description, p.costPrice, p.sellingPrice, change.movement?.quantity ?? 0, p.minStock, p.supplier, p.leadTimeDays, p.expectedDailySales, p.imageUrl, p.updatedAt, p.id, p.storeId)
    );
  } else {
    stmts.push(
      db
        .prepare(`UPDATE products SET quantity = quantity + ?, updated_at = ? WHERE id = ? AND store_id = ?`)
        .bind(change.movement!.quantity, p.updatedAt, p.id, p.storeId)
    );
  }
  if (change.movement) stmts.push(insertMovement(db, change.movement));
  stmts.push(insertActivity(db, change.activity));
  try {
    await db.batch(stmts);
  } catch (e) {
    const msg = String((e as Error).message);
    if (msg.includes("CHECK constraint")) throw new ValidationError({ quantity: "Not enough stock for this change" });
    if (msg.includes("UNIQUE constraint")) throw new ValidationError({ sku: "Another product already uses this code" });
    throw e;
  }
  // Return the stored row: quantity may differ if another device changed stock meanwhile.
  return { ...change, product: await getProduct(db, p.storeId, p.id) };
}

/* -------------------------------- Routing -------------------------------- */
async function readJson<T>(req: Request): Promise<T> {
  return readJsonLimit<T>(req, MAX_BODY_BYTES);
}

async function readJsonLimit<T>(req: Request, maxBytes: number): Promise<T> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new HttpError(413, "Request too large");
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request too large");
  try {
    return (text ? JSON.parse(text) : {}) as T;
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}

async function route(req: Request, env: Env): Promise<unknown> {
  const secure = new URL(req.url).protocol === "https:";
  const url = new URL(req.url);
  const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const method = req.method;
  const db = env.DB;

  if (parts[0] !== "api") throw new HttpError(404, "Not found");
  if (parts[1] === "health") return { ok: true };

  await ensureSchema(db);

  /* ----------------------------- Accounts ----------------------------- */
  if (parts[1] === "auth") {
    const action = parts[2];
    if (action === "signup" && method === "POST") {
      await rateLimit(db, `signup:${clientIp(req)}`, 5, 60 * 60_000, "Too many new accounts from this connection. Try again in an hour.");
      const { user, token } = await signUp(db, await readJson(req));
      return withCookie({ user }, sessionCookie(token, secure));
    }
    if (action === "login" && method === "POST") {
      await rateLimit(db, `login:${clientIp(req)}`, 30, 15 * 60_000, "Too many sign-in attempts. Wait 15 minutes and try again.");
      const { user, token } = await signIn(db, await readJson(req));
      return withCookie({ user }, sessionCookie(token, secure));
    }
    if (action === "delete" && method === "POST") {
      await deleteAccount(db, await requireUser(db, req), await readJson(req));
      return withCookie({ ok: true }, clearCookie(secure));
    }
    if (action === "logout" && method === "POST") {
      await signOut(db, req);
      return withCookie({ ok: true }, clearCookie(secure));
    }
    if (action === "me" && method === "GET") {
      const user = await currentUser(db, req);
      if (!user) throw new AuthError();
      return { user };
    }
    if (action === "me" && method === "PUT") {
      return { user: await updateName(db, await requireUser(db, req), await readJson(req)) };
    }
    if (action === "password" && method === "POST") {
      await changePassword(db, req, await requireUser(db, req), await readJson(req));
      return { ok: true };
    }
    throw new HttpError(404, "Not found");
  }

  /* ------------------------- Product photos ------------------------- */
  // GET /api/images/:id: only the owner of the photo's shop can see it.
  if (parts[1] === "images" && parts[2] && parts.length === 3 && method === "GET") {
    const viewer = await requireUser(db, req);
    const row = await db
      .prepare(
        `SELECT i.content_type, i.data FROM images i JOIN stores s ON s.id = i.store_id WHERE i.id = ? AND s.owner_id = ?`
      )
      .bind(parts[2], viewer.id)
      .first<Row>();
    if (!row) throw new HttpError(404, "Photo not found");
    const data = row.data;
    const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data as number[]);
    return new Response(bytes, {
      headers: {
        "content-type": s(row.content_type),
        // Photo ids never change content, so the browser can keep them.
        "cache-control": "private, max-age=31536000, immutable",
        ...API_SECURITY_HEADERS,
        // Photos are shown in <img> on our own pages only.
        "cross-origin-resource-policy": "same-origin",
      },
    });
  }

  if (parts[1] !== "stores") throw new HttpError(404, "Not found");
  const user = await requireUser(db, req);

  // /api/stores
  if (parts.length === 2) {
    if (method === "GET") {
      const { results } = await db
        .prepare(`SELECT * FROM stores WHERE owner_id = ? ORDER BY created_at`)
        .bind(user.id)
        .all<Row>();
      return results.map(toStore);
    }
    if (method === "POST") {
      await capCount(db, `SELECT COUNT(*) AS n FROM stores WHERE owner_id = ?`, [user.id], MAX_STORES_PER_USER, `You can have up to ${MAX_STORES_PER_USER} shops.`);
      const store = makeStore(await readJson<StoreInput>(req));
      const settings = { ...defaultSettings(store.id), ownerName: user.name, ownerEmail: user.email, onboardingComplete: true };
      await db.batch([
        db
          .prepare(`INSERT INTO stores (id, owner_id, name, location, phone, email, currency, business_type, registration_number, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .bind(store.id, user.id, store.name, store.location, store.phone, store.email, store.currency, store.businessType, store.registrationNumber, store.createdAt),
        settingsStatement(db, settings),
        insertActivity(db, makeActivity(store.id, "system", null, `Created store ${store.name}`)),
      ]);
      return store;
    }
  }

  const storeId = parts[2];
  const store = await getStore(db, storeId, user);
  const sub = parts[3];

  if (!sub && method === "PUT") {
    const input = validateStore(await readJson<StoreInput>(req));
    await db
      .prepare(`UPDATE stores SET name = ?, location = ?, phone = ?, email = ?, currency = ?, business_type = ?, registration_number = ? WHERE id = ?`)
      .bind(input.name, input.location, input.phone, input.email, input.currency, input.businessType, input.registrationNumber, storeId)
      .run();
    return { ...store, ...input };
  }

  if (sub === "snapshot" && method === "GET") {
    const since = new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString();
    const [settings, products, movements, activities, alertStates] = await Promise.all([
      getSettings(db, storeId),
      listProducts(db, storeId),
      db.prepare(`SELECT * FROM movements WHERE store_id = ? AND (created_at >= ? OR type = 'initial') ORDER BY created_at`).bind(storeId, since).all<Row>(),
      db.prepare(`SELECT * FROM activities WHERE store_id = ? ORDER BY created_at DESC LIMIT ?`).bind(storeId, ACTIVITY_LIMIT).all<Row>(),
      db.prepare(`SELECT * FROM alert_states WHERE store_id = ?`).bind(storeId).all<Row>(),
    ]);
    return {
      store,
      settings,
      products,
      movements: movements.results.map(toMovement),
      activities: activities.results.map(toActivity),
      alertStates: alertStates.results.map(toAlertState),
    };
  }

  if (sub === "products") {
    const id = parts[4];
    if (!id && method === "POST") {
      await capCount(db, `SELECT COUNT(*) AS n FROM products WHERE store_id = ?`, [storeId], MAX_PRODUCTS_PER_STORE, `A shop can have up to ${MAX_PRODUCTS_PER_STORE.toLocaleString("en")} products.`);
      const change = createProduct(storeId, await readJson<ProductInput>(req), await listProducts(db, storeId));
      return commitChange(db, change, "insert");
    }
    // POST /api/stores/:sid/products/import { products: [...] }: all rows valid, or nothing is added.
    if (id === "import" && method === "POST") {
      const { products: rows } = await readJsonLimit<{ products?: unknown }>(req, MAX_IMPORT_BODY_BYTES);
      if (!Array.isArray(rows) || rows.length === 0) throw new ValidationError({ rows: "The file has no products" });
      const existing = await listProducts(db, storeId);
      if (existing.length + rows.length > MAX_PRODUCTS_PER_STORE) {
        throw new HttpError(409, `A shop can have up to ${MAX_PRODUCTS_PER_STORE.toLocaleString("en")} products.`);
      }
      const { changes, errors } = prepareImport(storeId, rows as ProductInput[], existing);
      if (errors.length) {
        throw new ValidationError({ rows: `Row ${errors[0].row}: ${Object.values(errors[0].fields)[0]}` });
      }
      const movements = changes.flatMap((c) => (c.movement ? [c.movement] : []));
      const stmts = [bulkInsert(db, "products", changes.map((c) => productRow(c.product)))];
      if (movements.length) stmts.push(bulkInsert(db, "movements", movements.map(movementRow)));
      stmts.push(insertActivity(db, makeActivity(storeId, "product_added", null, `Imported ${changes.length} products`)));
      try {
        await db.batch(stmts);
      } catch (e) {
        if (String((e as Error).message).includes("UNIQUE constraint")) {
          throw new ValidationError({ rows: "A barcode in the file is already used by another product" });
        }
        throw e;
      }
      return { imported: changes.length };
    }
    if (id === "delete" && method === "POST") {
      const { ids } = await readJson<{ ids?: unknown }>(req);
      if (!Array.isArray(ids) || ids.length === 0 || ids.length > 500 || !ids.every((x) => typeof x === "string")) {
        throw new HttpError(400, "ids must be a list of product ids");
      }
      const json = JSON.stringify(ids);
      const names = await db
        .prepare(`SELECT id, name FROM products WHERE store_id = ? AND id IN (SELECT value FROM json_each(?))`)
        .bind(storeId, json)
        .all<Row>();
      const one = names.results.length === 1 ? names.results[0] : null;
      await db.batch([
        // Photos stored for these products go too (before the products themselves).
        db
          .prepare(
            `DELETE FROM images WHERE store_id = ? AND ('/api/images/' || id) IN (SELECT image_url FROM products WHERE store_id = ? AND id IN (SELECT value FROM json_each(?)))`
          )
          .bind(storeId, storeId, json),
        db.prepare(`DELETE FROM movements WHERE store_id = ? AND product_id IN (SELECT value FROM json_each(?))`).bind(storeId, json),
        db.prepare(`DELETE FROM alert_states WHERE store_id = ? AND substr(key, 1, instr(key, ':') - 1) IN (SELECT value FROM json_each(?))`).bind(storeId, json),
        db.prepare(`DELETE FROM products WHERE store_id = ? AND id IN (SELECT value FROM json_each(?))`).bind(storeId, json),
        insertActivity(
          db,
          makeActivity(
            storeId,
            "product_deleted",
            one ? { id: s(one.id), name: s(one.name) } : null,
            one ? `Deleted ${s(one.name)}` : `Deleted ${names.results.length} products`
          )
        ),
      ]);
      return { deleted: names.results.length };
    }
    if (id && method === "PUT") {
      const current = await getProduct(db, storeId, id);
      const change = updateProduct(current, await readJson<ProductInput>(req), await listProducts(db, storeId));
      const saved = await commitChange(db, change, "update");
      // A replaced or removed stored photo is no longer used anywhere.
      const oldImage = storedImageId(current.imageUrl);
      if (oldImage && current.imageUrl !== saved.product.imageUrl) {
        await db.prepare(`DELETE FROM images WHERE id = ? AND store_id = ?`).bind(oldImage, storeId).run();
      }
      return saved;
    }
  }

  // POST /api/stores/:sid/movements/batch: a till basket or a supplier delivery.
  // Stock changes run in one D1 batch (a transaction): if any line would take
  // stock below zero, the CHECK constraint rolls the whole basket back.
  if (sub === "movements" && parts[4] === "batch" && method === "POST") {
    const input = await readJson<BatchInput>(req);
    const change = applyBatch(storeId, await listProducts(db, storeId), input);
    const stmts: D1PreparedStatement[] = [];
    for (const m of change.movements) {
      stmts.push(
        db
          .prepare(`UPDATE products SET quantity = quantity + ?, updated_at = ? WHERE id = ? AND store_id = ?`)
          .bind(m.quantity, m.createdAt, m.productId, storeId)
      );
      stmts.push(insertMovement(db, m));
    }
    stmts.push(insertActivity(db, change.activity));
    try {
      await db.batch(stmts);
    } catch (e) {
      if (String((e as Error).message).includes("CHECK constraint")) {
        throw new ValidationError({ items: "Stock changed while you were selling. Check the quantities and try again." });
      }
      throw e;
    }
    // Return stored rows: another device may have changed stock meanwhile.
    const ids = new Set(change.products.map((p) => p.id));
    const fresh = (await listProducts(db, storeId)).filter((p) => ids.has(p.id));
    return { ...change, products: fresh };
  }

  if (sub === "movements" && !parts[4] && method === "POST") {
    const input = await readJson<MovementInput>(req);
    const product = await getProduct(db, storeId, String(input.productId ?? ""));
    return commitChange(db, applyMovement(product, input), "movement");
  }

  if (sub === "alerts" && parts[4] && method === "PUT") {
    const body = await readJson<{ status?: string; quantityAtAction?: number }>(req);
    if (body.status !== "resolved" && body.status !== "dismissed") throw new HttpError(400, "status must be resolved or dismissed");
    const state: AlertState = {
      key: parts[4].slice(0, 200),
      storeId,
      status: body.status,
      quantityAtAction: Math.trunc(Number(body.quantityAtAction) || 0),
      createdAt: new Date().toISOString(),
    };
    await db
      .prepare(
        `INSERT INTO alert_states (store_id, key, status, quantity_at_action, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(store_id, key) DO UPDATE SET status = excluded.status, quantity_at_action = excluded.quantity_at_action, created_at = excluded.created_at`
      )
      .bind(storeId, state.key, state.status, state.quantityAtAction, state.createdAt)
      .run();
    return state;
  }

  if (sub === "settings" && method === "PUT") {
    const body = await readJson<Partial<StoreSettings>>(req);
    const base = defaultSettings(storeId);
    // Keep only known keys with the right type.
    const next = { ...(await getSettings(db, storeId)) } as Record<string, unknown>;
    for (const [k, v] of Object.entries(body)) {
      if (k in base && k !== "storeId" && typeof v === typeof (base as unknown as Record<string, unknown>)[k]) next[k] = v;
    }
    const settings = next as unknown as StoreSettings;
    await settingsStatement(db, settings).run();
    return settings;
  }

  // POST /api/stores/:sid/images/import { url }: copy a product-database photo
  // (Open Food Facts only) into the shop's storage, so customers' browsers never
  // load images from a third party.
  if (sub === "images" && parts[4] === "import" && method === "POST") {
    await photoLimits(db, user.id, storeId);
    const { url } = await readJson<{ url?: unknown }>(req);
    let target: URL;
    try {
      target = new URL(String(url ?? ""));
    } catch {
      throw new ValidationError({ imageUrl: "Not a valid photo link" });
    }
    if (target.protocol !== "https:" || !IMPORTABLE_IMAGE_HOSTS.includes(target.hostname)) {
      throw new ValidationError({ imageUrl: "Photos can only be copied from Open Food Facts" });
    }
    // Redirects are not followed, so the request can't be bounced to another host.
    const res = await fetch(target.toString(), { redirect: "manual", headers: { "user-agent": "ShelfWatch/1.0" } }).catch((e) => {
      console.error("photo import failed", String(e));
      return null;
    });
    if (!res || res.status !== 200) throw new ValidationError({ imageUrl: "Couldn't fetch that photo" });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!IMAGE_TYPES.includes(type)) throw new ValidationError({ imageUrl: "That link isn't a JPEG, PNG or WebP photo" });
    if (Number(res.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES) {
      throw new ValidationError({ imageUrl: "Photo is too large (max 1 MB)" });
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES || !looksLikeImage(bytes, type)) {
      throw new ValidationError({ imageUrl: "That link isn't a usable photo" });
    }
    const id = uid();
    await db
      .prepare(`INSERT INTO images (id, store_id, content_type, data, created_at) VALUES (?, ?, ?, ?, ?)`)
      .bind(id, storeId, type, bytes, new Date().toISOString())
      .run();
    return { url: `/api/images/${id}` };
  }

  // POST /api/stores/:sid/images: raw JPEG/PNG/WebP body (the app resizes photos first).
  if (sub === "images" && !parts[4] && method === "POST") {
    await photoLimits(db, user.id, storeId);
    const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!IMAGE_TYPES.includes(type)) throw new ValidationError({ imageUrl: "Use a JPEG, PNG or WebP photo" });
    const declared = Number(req.headers.get("content-length") ?? 0);
    if (declared > MAX_IMAGE_BYTES) throw new ValidationError({ imageUrl: "Photo is too large (max 1 MB)" });
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.byteLength === 0) throw new ValidationError({ imageUrl: "The photo is empty" });
    if (bytes.byteLength > MAX_IMAGE_BYTES) throw new ValidationError({ imageUrl: "Photo is too large (max 1 MB)" });
    if (!looksLikeImage(bytes, type)) throw new ValidationError({ imageUrl: "That file isn't a valid photo" });
    const id = uid();
    await db
      .prepare(`INSERT INTO images (id, store_id, content_type, data, created_at) VALUES (?, ?, ?, ?, ?)`)
      .bind(id, storeId, type, bytes, new Date().toISOString())
      .run();
    return { url: `/api/images/${id}` };
  }

  if (sub === "demo" && method === "POST") {
    await db.batch([...wipeStatements(db, storeId), ...demoStatements(db, storeId)]);
    return { ok: true };
  }

  if (sub === "clear" && method === "POST") {
    await db.batch([
      ...wipeStatements(db, storeId),
      insertActivity(db, makeActivity(storeId, "system", null, "Cleared all products and history")),
    ]);
    return { ok: true };
  }

  throw new HttpError(404, "Not found");
}

/* ------------------------------ Responses ------------------------------ */
class WithCookie {
  constructor(public body: unknown, public cookie: string) {}
}
function withCookie(body: unknown, cookie: string) {
  return new WithCookie(body, cookie);
}

function json(body: unknown, status: number, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...API_SECURITY_HEADERS, ...headers },
  });
}

const worker = {
  async fetch(req: Request, env: Env): Promise<Response> {
    // The web app and API share one origin, so a write from any other site is
    // refused (defence against cross-site request forgery on top of SameSite).
    const origin = req.headers.get("origin");
    const url = new URL(req.url);
    // Local development only: the Next dev server (another localhost port) proxies /api here.
    const localDev = url.hostname === "localhost" && origin !== null && /^http:\/\/localhost:\d+$/.test(origin);
    if (req.method !== "GET" && req.method !== "HEAD" && origin && origin !== url.origin && !localDev) {
      return json({ error: "Cross-site request refused" }, 403);
    }
    try {
      const result = await route(req, env);
      if (result instanceof Response) return result;
      if (result instanceof WithCookie) return json(result.body, 200, { "set-cookie": result.cookie });
      return json(result, 200);
    } catch (e) {
      if (e instanceof AuthError) return json({ error: e.message }, 401);
      if (e instanceof ValidationError) return json({ error: e.message, fields: e.fields }, 400);
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Server error" }, 500);
    }
  },
};

export default worker;
