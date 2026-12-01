/** Public facts about the service, used on the legal pages and in metadata. */
export const SITE = {
  name: "ShelfWatch",
  url: "https://shelfwatch.hamza-shelfwatch.workers.dev",
  description:
    "Stock tracking and restock forecasts for spaza shops, convenience stores and independent retailers.",
  /** Shown on the privacy and terms pages when set. */
  supportEmail: "",
  legalUpdated: "1 December 2026",
};

/** Pages anyone can open without signing in. */
export const PUBLIC_PATHS = ["/privacy", "/terms"];
