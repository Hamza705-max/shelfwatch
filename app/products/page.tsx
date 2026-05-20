"use client";

import { ProductList } from "@/components/products/product-list";
import { ProductsToolbar } from "@/components/products/products-toolbar";
import { useProducts } from "@/hooks/use-products";

export default function ProductsPage() {
  const {
    filteredProducts,
    products,
    loaded,
    search,
    setSearch,
    categoryFilter,
    setCategoryFilter,
    addProduct,
    updateProduct,
    deleteProduct,
  } = useProducts();

  return (
    <div className="space-y-6">
      <ProductsToolbar
        search={search}
        onSearchChange={setSearch}
        categoryFilter={categoryFilter}
        onCategoryChange={setCategoryFilter}
        onAdd={addProduct}
        productCount={products.length}
      />
      <ProductList
        products={filteredProducts}
        loaded={loaded}
        onUpdate={updateProduct}
        onDelete={deleteProduct}
      />
    </div>
  );
}
