"use client";

import { ProductList } from "@/components/products/product-list";
import { ProductsToolbar } from "@/components/products/products-toolbar";

export default function ProductsPage() {
  return (
    <div className="space-y-5 sm:space-y-6">
      <ProductsToolbar />
      <ProductList />
    </div>
  );
}
