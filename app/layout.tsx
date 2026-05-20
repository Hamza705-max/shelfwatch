import type { Metadata } from "next";
import { DM_Sans, Syne } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  title: "ShelfWatch — AI Retail Stock Tracker",
  description:
    "Track inventory, get low-stock alerts, and predict restock timing for small retail shops.",
  openGraph: {
    title: "ShelfWatch",
    description: "AI-powered retail stock tracker for small shops",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${dmSans.variable} ${syne.variable} min-h-screen antialiased`}
      >
        <div className="app-mesh" aria-hidden />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
