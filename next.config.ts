import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is client-rendered against the API, so the app ships as
  // static files (out/) served by Cloudflare. See site/README.md.
  output: "export",
};

export default nextConfig;
