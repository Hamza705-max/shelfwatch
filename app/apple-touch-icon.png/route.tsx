import { brandIcon } from "@/lib/brand-icon";

export const dynamic = "force-static";

/** iPhone / iPad home-screen icon. iOS rounds the corners itself, so fill the square. */
export function GET() {
  return brandIcon(180, { maskable: true });
}
