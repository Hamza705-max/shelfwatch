import type { Category } from "@/types";

export interface BarcodeProduct {
  name: string;
  imageUrl: string;
  category: Category | null;
  source: "Open Food Facts";
}

/** Photo hosts the API will copy from (Open Food Facts only). */
export const IMPORTABLE_IMAGE_HOSTS = ["images.openfoodfacts.org", "static.openfoodfacts.org"];

/** Retail barcodes: EAN-8, UPC-A (12), EAN-13, GTIN-14. */
export function isRetailBarcode(code: string): boolean {
  return /^\d{8}$|^\d{12,14}$/.test(code);
}

const CATEGORY_HINTS: [RegExp, Category][] = [
  [/beverage|drink|soda|juice|water|coffee|tea/, "Beverages"],
  [/bread|bakery|biscuit|cake/, "Bakery"],
  [/dairy|milk|cheese|yogurt|yoghurt|egg/, "Dairy"],
  [/snack|chips|crisp|chocolate|candy|sweet/, "Snacks"],
  [/cleaning|household|detergent|paper/, "Household"],
  [/hygiene|soap|shampoo|toothpaste|beauty|personal/, "Personal care"],
  [/cereal|rice|pasta|flour|sugar|oil|canned|sauce|spread|noodle|grocer/, "Groceries"],
];

/**
 * Look up product details for a retail barcode in Open Food Facts, a free,
 * open product database. Only the barcode number is sent. Returns null when
 * the product isn't listed or the lookup fails: callers fall back to typing.
 */
export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<BarcodeProduct | null> {
  if (!isRetailBarcode(code)) return null;
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,quantity,image_front_small_url,image_front_url,categories_tags`,
      { signal }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status?: number;
      product?: {
        product_name?: string;
        brands?: string;
        quantity?: string;
        image_front_small_url?: string;
        image_front_url?: string;
        categories_tags?: string[];
      };
    };
    const p = data.product;
    if (data.status !== 1 || !p?.product_name) return null;
    // Add the brand only when the name doesn't already say it ("Coca-Cola Original"
    // shouldn't become "COCA-COLA SERVICES SA/NV Coca-Cola Original").
    const brand = p.brands?.split(",")[0]?.trim() ?? "";
    const brandWord = brand.split(/[\s-]+/)[0]?.toLowerCase() ?? "";
    const showBrand = brand && brand.length <= 24 && !p.product_name.toLowerCase().includes(brandWord);
    const name = [showBrand ? brand : "", p.product_name, p.quantity]
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);
    const tags = (p.categories_tags ?? []).join(" ").toLowerCase();
    const category = CATEGORY_HINTS.find(([re]) => re.test(tags))?.[1] ?? null;
    const image = p.image_front_url || p.image_front_small_url || "";
    return {
      name,
      imageUrl: image.startsWith("https://") ? image : "",
      category,
      source: "Open Food Facts",
    };
  } catch {
    return null;
  }
}
