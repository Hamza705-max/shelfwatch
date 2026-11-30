import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflare()],
	resolve: {
		// The Worker reuses the web app's domain modules, which import "@/types".
		alias: { "@": fileURLToPath(new URL("..", import.meta.url)) },
	},
});
