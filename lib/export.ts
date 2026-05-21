import type { Product } from "@/types";

export function exportProductsToCsv(products: Product[]): void {
  const headers = [
    "Name",
    "Category",
    "Quantity",
    "Price",
    "Low Stock Threshold",
    "Avg Daily Sales",
    "Value",
    "Image URL",
  ];

  const rows = products.map((p) => [
    p.name,
    p.category,
    p.quantity,
    p.price,
    p.lowStockThreshold,
    p.averageDailySales,
    (p.quantity * p.price).toFixed(2),
    p.image,
  ]);

  const csv = [headers, ...rows]
    .map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
    )
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `shelfwatch-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
