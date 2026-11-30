import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// In production the app is a static export (out/) served by the same
// Cloudflare Worker as the API, so /api/* is same-origin.
// In development, /api/* is proxied to the Worker running locally
// (`npx cf dev --port 8788` in worker/), which keeps sign-in cookies same-origin.
export default function config(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    return {
      async rewrites() {
        return [
          {
            source: "/api/:path*",
            destination: `${process.env.API_DEV_ORIGIN ?? "http://localhost:8788"}/api/:path*`,
          },
        ];
      },
    };
  }
  return { output: "export" };
}
