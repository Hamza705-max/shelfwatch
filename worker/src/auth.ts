/**
 * Accounts and sessions.
 *
 * - Passwords: PBKDF2-SHA256 (100,000 iterations, the Workers maximum) with a
 *   random 16-byte salt per user. Plain passwords are never stored or logged.
 * - Sessions: a random 32-byte token in an HttpOnly, Secure, SameSite=Lax
 *   cookie. Only its SHA-256 hash is stored, so a database leak can't be
 *   replayed as a login.
 * - Brute force: more than 8 failed sign-ins for one email in 15 minutes
 *   blocks further attempts for that email until the window passes.
 */

import { ValidationError, uid } from "../../lib/domain";

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
}
interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<unknown[]>;
}

const COOKIE = "sw_session";
const SESSION_DAYS = 30;
const PBKDF2_ITERATIONS = 100_000;
const MAX_FAILED = 8;
const FAILED_WINDOW_MS = 15 * 60 * 1000;

export class AuthError extends Error {
  constructor(message = "Please sign in") {
    super(message);
  }
}

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer | Uint8Array): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function randomHex(bytes: number): string {
  return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function sha256(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations: PBKDF2_ITERATIONS },
    key,
    256
  );
  return toHex(bits);
}

function equalHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function normaliseEmail(v: unknown): string {
  return String(v ?? "").trim().toLowerCase();
}

function validateCredentials(email: string, password: string, name?: string) {
  const errors: Record<string, string> = {};
  if (name !== undefined && !name.trim()) errors.name = "Enter your name";
  if (name && name.length > 80) errors.name = "Keep your name under 80 characters";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) errors.email = "Enter a valid email address";
  if (password.length < 8) errors.password = "Use at least 8 characters";
  else if (password.length > 128) errors.password = "Use at most 128 characters";
  if (Object.keys(errors).length) throw new ValidationError(errors);
}

const toUser = (r: Record<string, unknown>): User => ({
  id: String(r.id),
  email: String(r.email),
  name: String(r.name),
  createdAt: String(r.created_at),
});

/* ------------------------------- Cookies ------------------------------- */
export function sessionCookie(token: string, secure: boolean): string {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure ? "; Secure" : ""}`;
}

export function clearCookie(secure: boolean): string {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}

function readCookie(req: Request): string | null {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return v.join("=") || null;
  }
  return null;
}

/* ------------------------------- Sessions ------------------------------- */
async function createSession(db: D1Database, userId: string): Promise<string> {
  const token = randomHex(32);
  const now = Date.now();
  await db
    .prepare(`INSERT INTO sessions (id_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`)
    .bind(await sha256(token), userId, new Date(now).toISOString(), new Date(now + SESSION_DAYS * 86400_000).toISOString())
    .run();
  return token;
}

/** The signed-in user, or null. */
export async function currentUser(db: D1Database, req: Request): Promise<User | null> {
  const token = readCookie(req);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const row = await db
    .prepare(
      `SELECT u.id, u.email, u.name, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id_hash = ? AND s.expires_at > ?`
    )
    .bind(await sha256(token), new Date().toISOString())
    .first();
  return row ? toUser(row) : null;
}

export async function requireUser(db: D1Database, req: Request): Promise<User> {
  const user = await currentUser(db, req);
  if (!user) throw new AuthError();
  return user;
}

/* ------------------------------- Actions ------------------------------- */
export async function signUp(
  db: D1Database,
  body: { name?: unknown; email?: unknown; password?: unknown }
): Promise<{ user: User; token: string }> {
  const email = normaliseEmail(body.email);
  const name = String(body.name ?? "").trim();
  const password = String(body.password ?? "");
  validateCredentials(email, password, name);

  const exists = await db.prepare(`SELECT 1 FROM users WHERE email = ?`).bind(email).first();
  if (exists) throw new ValidationError({ email: "An account with this email already exists. Sign in instead." });

  const salt = randomHex(16);
  const user: User = { id: uid(), email, name, createdAt: new Date().toISOString() };
  try {
    await db
      .prepare(`INSERT INTO users (id, email, name, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(user.id, email, name, await hashPassword(password, salt), salt, user.createdAt)
      .run();
  } catch (e) {
    if (String((e as Error).message).includes("UNIQUE")) {
      throw new ValidationError({ email: "An account with this email already exists. Sign in instead." });
    }
    throw e;
  }
  return { user, token: await createSession(db, user.id) };
}

export async function signIn(
  db: D1Database,
  body: { email?: unknown; password?: unknown }
): Promise<{ user: User; token: string }> {
  const email = normaliseEmail(body.email);
  const password = String(body.password ?? "");
  if (!email || !password) throw new ValidationError({ email: "Enter your email and password" });

  const since = new Date(Date.now() - FAILED_WINDOW_MS).toISOString();
  const failed = await db
    .prepare(`SELECT COUNT(*) AS n FROM login_attempts WHERE email = ? AND created_at > ?`)
    .bind(email, since)
    .first<{ n: number }>();
  if ((failed?.n ?? 0) >= MAX_FAILED) {
    throw new ValidationError({ password: "Too many failed attempts. Wait 15 minutes and try again." });
  }

  const row = await db.prepare(`SELECT * FROM users WHERE email = ?`).bind(email).first();
  // Hash even when the user doesn't exist so response time doesn't reveal which emails have accounts.
  const salt = row ? String(row.password_salt) : "00".repeat(16);
  const hash = await hashPassword(password, salt);
  if (!row || !equalHex(hash, String(row.password_hash))) {
    await db.prepare(`INSERT INTO login_attempts (email, created_at) VALUES (?, ?)`).bind(email, new Date().toISOString()).run();
    throw new ValidationError({ password: "Email or password is incorrect" });
  }
  await db.prepare(`DELETE FROM login_attempts WHERE email = ?`).bind(email).run();
  return { user: toUser(row), token: await createSession(db, String(row.id)) };
}

export async function signOut(db: D1Database, req: Request): Promise<void> {
  const token = readCookie(req);
  if (token) await db.prepare(`DELETE FROM sessions WHERE id_hash = ?`).bind(await sha256(token)).run();
}

export async function updateName(db: D1Database, user: User, body: { name?: unknown }): Promise<User> {
  const name = String(body.name ?? "").trim();
  if (!name) throw new ValidationError({ name: "Enter your name" });
  if (name.length > 80) throw new ValidationError({ name: "Keep your name under 80 characters" });
  await db.prepare(`UPDATE users SET name = ? WHERE id = ?`).bind(name, user.id).run();
  return { ...user, name };
}

/** True when `password` is this user's current password. */
export async function passwordMatches(db: D1Database, userId: string, password: string): Promise<boolean> {
  const row = await db.prepare(`SELECT password_hash, password_salt FROM users WHERE id = ?`).bind(userId).first();
  if (!row) return false;
  return equalHex(await hashPassword(password, String(row.password_salt)), String(row.password_hash));
}

/** Change password; signs out every other session. */
export async function changePassword(
  db: D1Database,
  req: Request,
  user: User,
  body: { currentPassword?: unknown; newPassword?: unknown }
): Promise<void> {
  const current = String(body.currentPassword ?? "");
  const next = String(body.newPassword ?? "");
  const row = await db.prepare(`SELECT password_hash, password_salt FROM users WHERE id = ?`).bind(user.id).first();
  if (!row || !equalHex(await hashPassword(current, String(row.password_salt)), String(row.password_hash))) {
    throw new ValidationError({ currentPassword: "Current password is incorrect" });
  }
  if (next.length < 8) throw new ValidationError({ newPassword: "Use at least 8 characters" });
  if (next.length > 128) throw new ValidationError({ newPassword: "Use at most 128 characters" });
  const salt = randomHex(16);
  const keep = await sha256(readCookie(req) ?? "");
  await db.batch([
    db.prepare(`UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?`).bind(await hashPassword(next, salt), salt, user.id),
    db.prepare(`DELETE FROM sessions WHERE user_id = ? AND id_hash != ?`).bind(user.id, keep),
  ]);
}
