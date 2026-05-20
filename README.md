# ShelfWatch

AI-powered retail stock tracker for small shops. Track inventory, spot low stock, see fast-selling items, and get simple restock predictions — no backend auth required.

![ShelfWatch Dashboard](./public/screenshot.svg)

> **Portfolio tip:** Run `npm run dev`, capture the dashboard, and replace `public/screenshot.svg` with a real `screenshot.png` for recruiters.

## Demo

**Live repo:** [github.com/Hamza705-max/shelfwatch](https://github.com/Hamza705-max/shelfwatch)

Deploy to [Vercel](https://vercel.com) for a live demo — import the repo and deploy in one click.

## Features

### Inventory (CRUD)
- Add, edit, and delete products
- Product image (URL), quantity, price, and category
- Search and filter by category
- Low-stock badges on product cards

### Dashboard
- Total products, low-stock count, inventory value, out-of-stock count
- Low-stock alert banner
- Category pie chart and fast-selling bar chart
- Recent activity feed (stored in localStorage)
- Restock predictions: `days remaining ≈ stock ÷ average daily sales`

### UX
- Dark / light mode (system default)
- Mobile-responsive layout with bottom nav
- Loading skeletons
- Toast notifications (Sonner)
- Subtle enter animations

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | [Next.js](https://nextjs.org) (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| UI | shadcn/ui-style components (Radix primitives) |
| Charts | Recharts |
| State / storage | React hooks + `localStorage` |
| Theme | next-themes |

## Getting Started

### Prerequisites
- Node.js 20+
- npm

### Installation

```bash
git clone https://github.com/yourusername/shelfwatch.git
cd shelfwatch
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Demo inventory loads on first visit.

### Build

```bash
npm run build
npm start
```

## Project Structure

```
shelfwatch/
├── app/              # Routes (dashboard, products)
├── components/       # UI, layout, dashboard, products
├── hooks/            # useProducts (CRUD + filters + stats)
├── lib/              # storage, predictions, seed data, utils
├── types/            # Product, Activity, Category types
└── public/           # Static assets + screenshot
```

## Future Improvements

- [ ] Supabase sync for multi-device backup
- [ ] Barcode scanner for quick product entry
- [ ] Export inventory to CSV
- [ ] Email / push notifications for low stock
- [ ] Sales history tracking for smarter predictions
- [ ] Multi-shop / staff roles

## License

MIT — use freely for portfolio and learning.
