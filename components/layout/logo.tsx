import Link from "next/link";

export function LogoMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="6" fill="hsl(var(--primary))" />
      <path d="M6 9h12M6 13h12M6 17h7" stroke="white" strokeWidth="2" strokeLinecap="round" />
      <circle cx="17" cy="17" r="1.6" fill="white" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 rounded-md text-[15px] font-semibold tracking-tight">
      <LogoMark />
      ShelfWatch
    </Link>
  );
}
