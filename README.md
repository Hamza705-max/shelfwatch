# ShelfWatch

Inventory management for small shops, spaza shops, convenience stores and
independent retailers. Track stock, record sales and deliveries, and get
restocking forecasts based on your real sales history.

**Live:** https://shelfwatch.hamza-shelfwatch.workers.dev · **Repo:** [github.com/Hamza705-max/shelfwatch](https://github.com/Hamza705-max/shelfwatch)

## Pages

| Page | What it does |
| --- | --- |
| **Dashboard** | Key numbers, restocking predictions with urgency, stock overview, inventory health score, fast movers, recent activity |
| **Products** | Search, category/status filters, sortable table, bulk export/delete, add/edit with validation, product photos (camera or upload), barcode scanning (find or add a product; names and photos looked up in Open Food Facts), detail panel with forecast and stock history |
| **Alerts** | Out of stock, critical, predicted stockouts, low stock, overstock and unusual sales, ranked by urgency, with restock / resolve / dismiss |
| **Analytics** | Sales (revenue, units, profit, trends vs previous period), inventory (value, turnover, dead stock, categories), forecast (stockouts in 7/14/30 days, purchase plan and spend) |
| **Sell** | Quick checkout: scan (camera or handheld scanner) or tap best-sellers into a basket, then record the whole sale at once |
| **Settings** | Store profile, forecasting rules, notification preferences, account, data and sync |

Also: supplier order lists (grouped by supplier, share on WhatsApp or copy, mark as received to restock), CSV product import with a row-by-row preview, accounts (sign up, sign in, shop setup, change password, delete account; each account sees only its own shops), a first-run setup guide, installable on phones (Add to Home screen), privacy policy and terms pages, multiple stores, global product search (Ctrl K), notification menu, dark mode, CSV export.

Security: hashed passwords, HttpOnly session cookies, rate limits on sign-up/sign-in/uploads, fair-use caps, cross-site request protection, and security headers (CSP, HSTS, frame blocking). See [worker/README.md](worker/README.md#accounts-and-security).

## Restocking engine

All forecasting lives in [`lib/forecast.ts`](lib/forecast.ts) (pure functions, no UI):

- Average daily sales = units sold in the forecast window ÷ days observed
- Demand rate blends in the last 7 days once there are 14+ days of history
- Days remaining = stock ÷ demand rate; stockout date = today + days remaining
- Safety stock = demand rate × safety-stock days
- Reorder point = demand rate × supplier lead time + safety stock
- Recommended order = demand over (lead time + order cycle) + safety stock − stock

Every forecast carries a confidence level. Products with little or no sales
history are labelled as estimates, and products with no data get no prediction.
Urgency: critical (≤ 2 days), high (3–5), medium (6–10), healthy (> 10).

## Architecture

```
app/            Next.js routes (5 pages)
components/     ui/ primitives, layout/ shell, and one folder per page
context/        InventoryProvider: loads data, runs forecasts and alerts
lib/forecast.ts restocking engine
lib/alerts.ts   alert rules
lib/analytics.ts sales and inventory analytics
lib/domain.ts   validation and stock-change rules (shared with the Worker)
lib/data/       repository interface + browser storage and Cloudflare adapters
worker/         Cloudflare Worker + D1 backend
```

The UI talks only to the `InventoryRepository` interface in `lib/data`. With
`NEXT_PUBLIC_BACKEND=cloudflare` (set in `.env.production`), the app uses
accounts and the Cloudflare API on the same origin; otherwise it runs in
browser-only mode with no accounts. See [worker/README.md](worker/README.md).

## Getting started

```bash
npm install
cd worker && npm install && npx cf dev --port 8788   # local API + test database
npm run dev                                          # in the project root
```

Open http://localhost:3000, create an account and set up a shop. With
`NEXT_PUBLIC_BACKEND=cloudflare` in `.env.local` the dev server proxies `/api`
to the local Worker. Without it, the app runs in browser-only mode.

## Deploying

`npm run build` (static export to `out/`), then `npx cf deploy` in `worker/`.
One Worker serves both the app and the API; see [worker/README.md](worker/README.md).

## Tech stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS v4 · Radix UI · Recharts ·
Cloudflare Workers · D1

## License

MIT
