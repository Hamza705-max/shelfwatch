import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "shelfwatch-api",
		compatibilityDate: "2026-11-27",
		entrypoint,
		workersDev: true,
		env: {
			// Created on first deploy if it doesn't exist yet.
			DB: bindings.d1({ name: "shelfwatch-db" }),
			// Web app origins allowed to call the API (comma-separated).
			ALLOWED_ORIGINS: bindings.text("http://localhost:3000,https://shelfwatch.hamza-shelfwatch.workers.dev"),
			// Shared access token. Local: .dev.vars. Deploy: --secrets-file.
			API_TOKEN: bindings.secret(),
		},
	},
});
