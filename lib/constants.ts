export const STORAGE_KEYS = {
  products: "shelfwatch_products",
  activities: "shelfwatch_activities",
  seeded: "shelfwatch_seeded",
  settings: "shelfwatch_settings",
} as const;

export const DEFAULT_LOW_STOCK_THRESHOLD = 10;

export const PLACEHOLDER_IMAGES: Record<string, string> = {
  Dairy: "https://images.unsplash.com/photo-1628088062854-d1870b4553da?w=400&h=400&fit=crop",
  Bakery: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&h=400&fit=crop",
  Produce: "https://images.unsplash.com/photo-1610832958506-aa5636816cf9?w=400&h=400&fit=crop",
  Beverages: "https://images.unsplash.com/photo-1544145945-f90425340c7e?w=400&h=400&fit=crop",
  Snacks: "https://images.unsplash.com/photo-1599490659213-e2b9527bd087?w=400&h=400&fit=crop",
  Household: "https://images.unsplash.com/photo-1585421514284-efb74c7a73c5?w=400&h=400&fit=crop",
  Other: "https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&h=400&fit=crop",
};

export const SORT_LABELS: Record<string, string> = {
  "name-asc": "Name A–Z",
  "name-desc": "Name Z–A",
  "quantity-asc": "Stock: Low to High",
  "quantity-desc": "Stock: High to Low",
  "price-asc": "Price: Low to High",
  "price-desc": "Price: High to Low",
  urgency: "Restock urgency",
};
