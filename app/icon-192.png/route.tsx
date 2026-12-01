import { brandIcon } from "@/lib/brand-icon";

export const dynamic = "force-static";

/** 192 px home-screen icon (referenced by manifest.webmanifest). */
export function GET() {
  return brandIcon(192);
}
