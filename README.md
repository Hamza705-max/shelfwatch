# ShelfWatch

AI-powered retail stock tracker for small shops. Track inventory, spot low stock, see fast-selling items, and get simple restock predictions — no backend auth required.

![ShelfWatch Dashboard](./public/screenshot.svg)

**Repo:** [github.com/Hamza705-max/shelfwatch](https://github.com/Hamza705-max/shelfwatch)

## Features

### Inventory
- Full CRUD with images, price, category, thresholds
- **Quick stock adjust** (+/−) on cards, table, and detail sheet
- **Grid & list views** with sort (name, stock, price, urgency)
- Filter chips: all, low stock, out of stock, healthy
- Product detail sheet with duplicate, edit, delete
- Search + category filter

### Pages
| Page | Purpose |
|------|---------|
| **Dashboard** | Stats, charts, restock AI, activity, quick actions |
| **Products** | Full inventory management |
| **Alerts** | Low-stock & out-of-stock queue with quick restock |
| **Analytics** | Value by category, units mix, top SKUs |
| **Settings** | Defaults, CSV export, reset/clear data |

### Smart features
- Restock predictions: `days ≈ stock ÷ avg daily sales`
- Activity log (add, edit, delete, stock adjustments)
- CSV export
- Welcome onboarding
- Dark / light mode

### UX
- Fully responsive (mobile bottom nav, tablet, desktop sidebar)
- Glass UI, mesh backgrounds, touch-friendly controls
- Loading skeletons, toasts, animations

## Tech Stack

Next.js 16 · TypeScript · Tailwind CSS v4 · Radix UI · Recharts · localStorage

## Getting Started

```bash
git clone https://github.com/Hamza705-max/shelfwatch.git
cd shelfwatch
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm run build
npm start
```

## Project Structure

```
shelfwatch/
├── app/           # Dashboard, Products, Alerts, Analytics, Settings
├── components/    # UI, layout, dashboard, products, analytics
├── context/       # Global inventory state (ProductsProvider)
├── hooks/         # useProducts
├── lib/           # storage, predictions, export, sort
└── types/
```

## License

MIT
