import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** False during server prerender, true in the browser. Avoids time-based hydration mismatches. */
export function useMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
