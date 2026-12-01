import { brandIcon } from "@/lib/brand-icon";

export const dynamic = "force-static";

/** 512 px home-screen / splash icon (referenced by manifest.webmanifest). */
export function GET() {
  return brandIcon(512);
}
