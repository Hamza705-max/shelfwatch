# ShelfWatch API (Cloudflare Worker + D1)

The backend for ShelfWatch. It stores stores, products, stock movements
(sales, deliveries, adjustments), activity and alert decisions in a Cloudflare
D1 database. Validation, stock rules and demo data come from the same modules
the web app uses (`lib/domain.ts`, `lib/seed.ts`), so the two can't disagree.

```
worker/
  src/index.ts          routes, CORS, token check, D1 queries
  src/schema.ts         D1 schema (applied automatically on first request)
  cloudflare.config.ts  Worker name, D1 / text / secret bindings, workers.dev
  vite.config.ts        build (Cloudflare Vite plugin)
```

## How it works

- **Schema**: every table uses `CREATE TABLE IF NOT EXISTS` and is applied on
  the first request to each Worker instance, so there is no migration step.
- **Stock changes are atomic**: sales and restocks update stock with
  `quantity = quantity + delta` inside a D1 batch, and a `CHECK (quantity >= 0)`
  constraint rejects overselling even when two devices sell at once.
- **Auth**: if the `API_TOKEN` secret is set, every request (except
  `/api/health`) needs `Authorization: Bearer <token>`. In the app, enter the
  token in Settings → Account; it is stored only in that browser.
- **CORS**: `ALLOWED_ORIGINS` is a comma-separated list of web app origins
  (default `http://localhost:3000`).

## Configuration

| Name | Type | Purpose |
| --- | --- | --- |
| `DB` | D1 binding | The `shelfwatch-db` database |
| `ALLOWED_ORIGINS` | Plain-text variable | Origins allowed to call the API |
| `API_TOKEN` | Secret | Shared access token (recommended) |

## Deployed

- URL: https://shelfwatch-api.hamza-shelfwatch.workers.dev
- Worker: `shelfwatch-api`, database: `shelfwatch-db` (created on first deploy)

## Develop and deploy

Requires Node.js 22.23+, 24.22+ or 26.12+ and the Cloudflare CLI (`cf`), installed
locally by `npm install` in this folder.

```
cd worker
npm install
npx cf auth login            # once per machine
npm run build                # bundle into .cloudflare/output
npx cf deploy --secrets-file secrets.json
```

`secrets.json` (gitignored) holds the access token: `{"API_TOKEN":"..."}`.
The token is also kept in `worker/.api-token` (gitignored). Pass
`--secrets-file` on every deploy so the token stays set.

To allow another web app origin (for example a hosted frontend), change
`ALLOWED_ORIGINS` in `cloudflare.config.ts` and deploy again.

## Connect the web app

`.env.local` in the project root:

```
NEXT_PUBLIC_API_URL=https://shelfwatch-api.hamza-shelfwatch.workers.dev
```

Restart `npm run dev`, then enter the access token in Settings → Account.
The sidebar shows "Cloudflare sync" when the app is using the API.

## API

All responses are JSON. Validation errors return `400 { error, fields }`.

| Method | Path | |
| --- | --- | --- |
| GET | `/api/health` | Liveness check (no token needed) |
| GET / POST | `/api/stores` | List / create stores |
| PUT | `/api/stores/:sid` | Update store profile |
| GET | `/api/stores/:sid/snapshot` | Store, settings, products, 180 days of movements, activity, alert states |
| POST | `/api/stores/:sid/products` | Create product |
| PUT | `/api/stores/:sid/products/:id` | Update product (stock changes logged as adjustments) |
| POST | `/api/stores/:sid/products/delete` | `{ ids: [] }` bulk delete |
| POST | `/api/stores/:sid/movements` | `{ productId, type: sale\|restock\|adjustment, quantity, note }` |
| PUT | `/api/stores/:sid/alerts/:key` | `{ status: resolved\|dismissed, quantityAtAction }` |
| PUT | `/api/stores/:sid/settings` | Save store settings |
| POST | `/api/stores/:sid/demo` | Replace the store's data with demo data |
| POST | `/api/stores/:sid/clear` | Delete all products and history in the store |
