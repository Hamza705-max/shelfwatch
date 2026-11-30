# ShelfWatch

Inventory management for small shops, spaza shops, convenience stores and
independent retailers. Track stock, record sales and deliveries, and get
restocking forecasts based on your real sales history.

**Live:** https://shelfwatch.hamza-shelfwatch.workers.dev · **API:** https://shelfwatch-api.hamza-shelfwatch.workers.dev · **Repo:** [github.com/Hamza705-max/shelfwatch](https://github.com/Hamza705-max/shelfwatch)

## Pages

| Page | What it does |
| --- | --- |
| **Dashboard** | Key numbers, restocking predictions with urgency, stock overview, inventory health score, fast movers, recent activity |
| **Products** | Search, category/status filters, sortable table, bulk export/delete, add/edit with validation, detail panel with forecast and stock history |
| **Alerts** | Out of stock, critical, predicted stockouts, low stock, overstock and unusual sales, ranked by urgency, with restock / resolve / dismiss |
| **Analytics** | Sales (revenue, units, profit, trends vs previous period), inventory (value, turnover, dead stock, categories), forecast (stockouts in 7/14/30 days, purchase plan and spend) |
| **Settings** | Store profile, forecasting rules, notification preferences, account, data and sync |

Also: multiple stores, global product search (Ctrl K), notification menu, dark mode, CSV export.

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
`NEXT_PUBLIC_API_URL` set, data goes to the Cloudflare Worker; otherwise it is
kept in browser storage (useful for demos and offline use). See
[worker/README.md](worker/README.md) for the backend.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000. A demo store with 60 days of sample sales loads on
first run; you can start empty from the welcome screen or Settings.

To use the Cloudflare backend, add to `.env.local`:

```
NEXT_PUBLIC_API_URL=https://shelfwatch-api.<subdomain>.workers.dev
```

## Deploying

The web app is a static export (`output: "export"`) served from Cloudflare;
see [site/README.md](site/README.md). The API is a separate Worker; see
[worker/README.md](worker/README.md).

## Tech stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS v4 · Radix UI · Recharts ·
Cloudflare Workers · D1

## License

MIT
