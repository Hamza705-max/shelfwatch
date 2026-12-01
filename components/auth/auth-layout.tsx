import Link from "next/link";
import { BellRing, LineChart, PackageSearch } from "lucide-react";
import { LogoMark } from "@/components/layout/logo";

/** Two-column frame for sign-in, sign-up and shop setup. */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r bg-card p-10 lg:flex">
        <div className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          <LogoMark />
          ShelfWatch
        </div>
        <div className="max-w-md">
          <h2 className="text-2xl font-semibold tracking-tight">Know what to reorder, and when, before you run out.</h2>
          <p className="mt-3 text-sm text-muted-foreground">
            Stock tracking and restock forecasts for spaza shops, convenience stores and independent retailers.
          </p>
          <ul className="mt-8 space-y-4">
            {[
              { icon: PackageSearch, title: "Track every product", body: "Record sales and deliveries in a tap, from any device." },
              { icon: BellRing, title: "Get warned early", body: "Forecasts from your real sales show what runs out next." },
              { icon: LineChart, title: "See what sells", body: "Revenue, fast movers and stock that isn't moving." },
            ].map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-primary-soft text-primary-soft-foreground">
                  <Icon className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-medium">{title}</span>
                  <span className="block text-[13px] text-muted-foreground">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-subtle-foreground">Your shop&apos;s data is private to your account.</p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 text-[15px] font-semibold tracking-tight lg:hidden">
            <LogoMark />
            ShelfWatch
          </div>
          {children}
          <p className="mt-10 flex justify-center gap-4 text-xs text-subtle-foreground">
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
