# ShelfWatch web app hosting (Cloudflare)

Serves the ShelfWatch web app as static files from Cloudflare Workers static
assets. There is no server code: every page is rendered in the browser and
talks to the API in `worker/`.

- Live: https://shelfwatch.hamza-shelfwatch.workers.dev
- Worker name: `shelfwatch` (assets only)

## How it works

1. `next build` in the project root writes a static export to `out/`
   (`output: "export"` in `next.config.ts`). The API address from
   `.env.local` (`NEXT_PUBLIC_API_URL`) is built into the app at this step.
2. `cf deploy` in this folder publishes `out/` through the Cloudflare Vite
   plugin (`publicDir: "../out"`).
3. `/products` serves `products.html` (`htmlHandling: "auto-trailing-slash"`);
   unknown paths serve `404.html` (`notFoundHandling: "404-page"`).

## Deploy

Requires Node.js 22.23+, 24.22+ or 26.12+.

```
npm run build          # in the project root: static export to out/
cd site
npm install            # first time only
npx cf auth login      # once per machine
npx cf deploy
```

## If the site moves to another address

The API only accepts browser requests from origins listed in `ALLOWED_ORIGINS`
in `worker/cloudflare.config.ts`. Add the new origin there and redeploy the
API (see `worker/README.md`).

## Access

The site itself is public. Data is protected by the API's access token, which
each browser asks for once and stores locally.
