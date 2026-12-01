import Link from "next/link";
import type { Metadata } from "next";
import { SearchX } from "lucide-react";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-lg border bg-muted/60 text-muted-foreground">
        <SearchX className="size-6" />
      </div>
      <h1 className="text-lg font-semibold">This page doesn&apos;t exist</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">The link may be old or mistyped. Your shop&apos;s data is safe.</p>
      <Link
        href="/"
        className="mt-5 inline-flex h-9 items-center rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
      >
        Go to the dashboard
      </Link>
    </div>
  );
}
