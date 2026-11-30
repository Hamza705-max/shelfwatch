import { defineConfig } from "cf/config";

// Static hosting for the ShelfWatch web app: serves the Next.js static export
// (../out) with no Worker code. Build the app first with `npm run build` in
// the project root.
export default defineConfig({
	worker: {
		name: "shelfwatch",
		compatibilityDate: "2026-11-27",
		workersDev: true,
		assets: {
			// /products serves products.html
			htmlHandling: "auto-trailing-slash",
			// Unknown paths serve out/404.html with a 404 status
			notFoundHandling: "404-page",
		},
	},
});
