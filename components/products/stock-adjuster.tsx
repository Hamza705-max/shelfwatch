"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface StockAdjusterProps {
  quantity: number;
  onAdjust: (delta: number) => void;
  size?: "sm" | "md";
  className?: string;
}

export function StockAdjuster({
  quantity,
  onAdjust,
  size = "md",
  className,
}: StockAdjusterProps) {
  const btnSize = size === "sm" ? "icon" : "icon";
  const btnClass = size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const qtyClass = size === "sm" ? "min-w-[2rem] text-sm" : "min-w-[2.5rem] text-base";

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Button
        type="button"
        variant="outline"
        size={btnSize}
        className={cn(btnClass, "rounded-lg shrink-0")}
        onClick={() => onAdjust(-1)}
        disabled={quantity <= 0}
        aria-label="Decrease stock"
      >
        <Minus className="h-4 w-4" />
      </Button>
      <span
        className={cn(
          "text-center font-bold tabular-nums",
          qtyClass
        )}
      >
        {quantity}
      </span>
      <Button
        type="button"
        variant="default"
        size={btnSize}
        className={cn(btnClass, "rounded-lg shrink-0")}
        onClick={() => onAdjust(1)}
        aria-label="Increase stock"
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
}
