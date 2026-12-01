# ShelfWatch on Cloudflare (Worker + D1)

One Cloudflare Worker serves the whole product at
**https://shelfwatch.hamza-shelfwatch.workers.dev**:

- `/api/*` runs the Worker code: accounts, shops, products, stock movements.
- Everything else is the web app's static files (the Next.js export in `../out`).

Data lives in the D1 database `shelfwatch-db`. Validation, stock rules and demo
data come from the same modules the web app uses (`lib/domain.ts`,
`lib/seed.ts`).

```
worker/
  src/index.ts          routes, store ownership, D1 queries
  src/auth.ts           sign-up, sign-in, sessions, password changes
  src/schema.ts         D1 schema (applied automatically on first request)
  cloudflare.config.ts  Worker name, D1 binding, static assets, workers.dev
  vite.config.ts        build (Cloudflare Vite plugin); publishes ../out
```

## Accounts and security

- **Sign-up / sign-in** with email and password. Passwords are hashed with
  PBKDF2-SHA256 (100,000 iterations, random salt per user).
- **Sessions** use a random token in an `HttpOnly`, `Secure`, `SameSite=Lax`
  cookie, valid for 30 days. Only a SHA-256 hash of the token is stored.
- **Privacy**: every shop belongs to the account that created it. Other
  accounts get "not found" for it.
- **Brute force**: 8 failed sign-ins for an email within 15 minutes block
  further attempts for that email until the window passes.
- **Cross-site requests**: writes whose `Origin` isn't the site itself are
  refused (besides the `SameSite` cookie).
- Changing a password signs out the account's other devices.
- **Rate limits** (per connection, from Cloudflare's `CF-Connecting-IP`): 5 sign-ups
  per hour, 30 sign-in attempts per 15 minutes, 200 photo uploads per account per hour.
- **Fair-use caps**: 10 shops per account, 5,000 products and 5,000 photos per shop.
- **Delete account** (`POST /api/auth/delete`, needs the password) removes the user,
  sessions and every row in their shops.
- **Security headers**: API responses set `nosniff`, `DENY` framing, a `default-src 'none'`
  CSP, HSTS and a strict referrer policy. The web app's pages get a CSP, HSTS,
  Permissions-Policy (camera for this site only) and more from `public/_headers`.
- Expired sessions, old rate-limit rows and failed sign-in records older than a day are
  cleaned up automatically.
- Not yet available: password reset by email (no email service is set up).

## Product photos

- Stored in D1 (`images` table) per shop; served only to the shop's owner.
- The app shrinks photos to at most 1000 px before upload; the API accepts
  JPEG, PNG or WebP up to 1 MB and checks the file really is that format.
- Photos found by barcode lookup are copied from Open Food Facts by the API
  (that host only; redirects not followed), so browsers never load third-party images.
- Replacing or removing a photo, deleting a product, or clearing a shop deletes its stored photos.

## Develop locally

Requires Node.js 22.23+, 24.22+ or 26.12+.

```
cd worker && npm install && npx cf dev --port 8788    # API with a local test database
npm run dev                                           # in the project root: app on :3000
```

The Next dev server proxies `/api/*` to port 8788, so sign-in works the same
way as in production. Local data is separate from the live database.

## Deploy

```
npm run build                 # in the project root: static export to out/
cd worker
npx cf auth login             # once per machine
npx cf deploy
```

## API

All responses are JSON. Validation errors return `400 { error, fields }`;
missing or expired sessions return `401`.

| Method | Path | |
| --- | --- | --- |
| GET | `/api/health` | Liveness check |
| POST | `/api/auth/signup` | `{ name, email, password }`, signs in |
| POST | `/api/auth/login` | `{ email, password }` |
| POST | `/api/auth/logout` | Ends the session |
| GET / PUT | `/api/auth/me` | Current account / change name |
| POST | `/api/auth/password` | `{ currentPassword, newPassword }` |
| POST | `/api/auth/delete` | `{ password }`, deletes the account and all its data |
| GET / POST | `/api/stores` | The account's shops / create a shop |
| PUT | `/api/stores/:sid` | Update shop profile |
| GET | `/api/stores/:sid/snapshot` | Shop, settings, products, 180 days of movements, activity, alert states |
| POST | `/api/stores/:sid/products` | Create product |
| PUT | `/api/stores/:sid/products/:id` | Update product (stock changes logged as adjustments) |
| POST | `/api/stores/:sid/products/delete` | `{ ids: [] }` bulk delete |
| POST | `/api/stores/:sid/movements` | `{ productId, type: sale\|restock\|adjustment, quantity, note }` |
| POST | `/api/stores/:sid/movements/batch` | `{ type, items: [{ productId, quantity }], note }` (type is `sale` or `restock`), all lines or none |
| POST | `/api/stores/:sid/products/import` | `{ products: [...] }` up to 500, all valid or none added |
| PUT | `/api/stores/:sid/alerts/:key` | `{ status: resolved\|dismissed, quantityAtAction }` |
| PUT | `/api/stores/:sid/settings` | Save shop settings |
| POST | `/api/stores/:sid/demo` | Replace the shop's data with sample data |
| POST | `/api/stores/:sid/clear` | Delete all products and history in the shop |
| POST | `/api/stores/:sid/images` | Raw JPEG/PNG/WebP body (max 1 MB) → `{ url }` |
| POST | `/api/stores/:sid/images/import` | `{ url }` copy an Open Food Facts photo into the shop |
| GET | `/api/images/:id` | Product photo (owner only) |
