import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflare()],
	// The Next.js static export (run `npm run build` in the project root first).
	publicDir: "../out",
	resolve: {
		// The Worker reuses the web app's domain modules, which import "@/types".
		alias: { "@": fileURLToPath(new URL("..", import.meta.url)) },
	},
});
