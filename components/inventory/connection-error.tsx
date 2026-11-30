"use client";

import { useInventory } from "@/context/inventory-context";
import { ErrorState } from "@/components/ui/primitives";

/** Shown in place of a page when the shop's data can't be loaded. */
export function ConnectionError() {
  const { error, retry } = useInventory();
  return (
    <div className="max-w-xl">
      <ErrorState message={error ?? "Something went wrong"} onRetry={retry} />
    </div>
  );
}
