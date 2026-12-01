import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LogoMark } from "@/components/layout/logo";
import { SITE } from "@/lib/site";

/** Simple, readable frame for the privacy and terms pages. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <LogoMark />
            {SITE.name}
          </Link>
          <Link href="/" className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Back to the app
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">Last updated {SITE.legalUpdated}</p>
        <div className="mt-8 space-y-6 text-[14.5px] leading-relaxed [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:text-foreground/90 [&_ul]:space-y-1">
          {children}
        </div>
        <footer className="mt-12 flex gap-4 border-t pt-6 text-[13px] text-muted-foreground">
          <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
          <Link href="/terms" className="hover:text-foreground">Terms</Link>
          {SITE.supportEmail && (
            <a href={`mailto:${SITE.supportEmail}`} className="hover:text-foreground">{SITE.supportEmail}</a>
          )}
        </footer>
      </main>
    </div>
  );
}

export function ContactLine() {
  return SITE.supportEmail ? (
    <p>
      Questions or requests: email <a className="text-primary underline" href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.
    </p>
  ) : (
    <p>You can delete your account and all its data yourself at any time in Settings → Account.</p>
  );
}
