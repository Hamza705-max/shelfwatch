import type { Metadata } from "next";
import { SellView } from "@/components/sell/sell-view";

export const metadata: Metadata = { title: "Sell" };

export default function SellPage() {
  return <SellView />;
}
