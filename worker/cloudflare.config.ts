import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

// One Worker serves both the web app (static files from ../out) and the API
// (/api/*). Sharing one origin lets sign-in use a simple, secure cookie.
export default defineConfig({
	worker: {
		name: "shelfwatch",
		compatibilityDate: "2026-11-27",
		entrypoint,
		workersDev: true,
		assets: {
			// API requests run the Worker; everything else is a static file.
			runWorkerFirst: ["/api/*"],
			// /products serves products.html
			htmlHandling: "auto-trailing-slash",
			// Unknown paths serve 404.html with a 404 status
			notFoundHandling: "404-page",
		},
		env: {
			DB: bindings.d1({ id: "aed77b1a-75b1-4cd3-af08-083529c5b4bc", name: "shelfwatch-db" }),
		},
	},
});
