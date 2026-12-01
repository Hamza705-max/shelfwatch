import { brandIcon } from "@/lib/brand-icon";

export const dynamic = "force-static";

/** Full-bleed 512 px icon Android can crop into circles, squircles, etc. */
export function GET() {
  return brandIcon(512, { maskable: true });
}
