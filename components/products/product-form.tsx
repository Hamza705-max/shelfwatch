"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PLACEHOLDER_IMAGES, DEFAULT_LOW_STOCK_THRESHOLD } from "@/lib/constants";
import { useProducts } from "@/hooks/use-products";
import { CATEGORIES, type Category, type Product, type ProductInput } from "@/types";

interface ProductFormProps {
  product?: Product;
  onSubmit: (data: ProductInput) => void;
  onCancel: () => void;
}

const emptyForm: ProductInput = {
  name: "",
  image: PLACEHOLDER_IMAGES.Other,
  quantity: 0,
  price: 0,
  category: "Other",
  lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
  averageDailySales: 1,
};

export function ProductForm({ product, onSubmit, onCancel }: ProductFormProps) {
  const { settings } = useProducts();
  const [form, setForm] = useState<ProductInput>(emptyForm);

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name,
        image: product.image,
        quantity: product.quantity,
        price: product.price,
        category: product.category,
        lowStockThreshold: product.lowStockThreshold,
        averageDailySales: product.averageDailySales,
      });
    } else {
      setForm({
        ...emptyForm,
        lowStockThreshold:
          settings.defaultLowStockThreshold || DEFAULT_LOW_STOCK_THRESHOLD,
      });
    }
  }, [product, settings.defaultLowStockThreshold]);

  const handleCategoryChange = (category: Category) => {
    setForm((f) => ({
      ...f,
      category,
      image: f.image === emptyForm.image || Object.values(PLACEHOLDER_IMAGES).includes(f.image)
        ? PLACEHOLDER_IMAGES[category]
        : f.image,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSubmit({
      ...form,
      name: form.name.trim(),
      quantity: Math.max(0, Number(form.quantity)),
      price: Math.max(0, Number(form.price)),
      lowStockThreshold: Math.max(0, Number(form.lowStockThreshold)),
      averageDailySales: Math.max(0.1, Number(form.averageDailySales)),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Product name</Label>
        <Input
          id="name"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="e.g. Whole Milk"
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="quantity">Quantity</Label>
          <Input
            id="quantity"
            type="number"
            min={0}
            value={form.quantity}
            onChange={(e) =>
              setForm((f) => ({ ...f, quantity: Number(e.target.value) }))
            }
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="price">Price ($)</Label>
          <Input
            id="price"
            type="number"
            min={0}
            step={0.01}
            value={form.price}
            onChange={(e) =>
              setForm((f) => ({ ...f, price: Number(e.target.value) }))
            }
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Category</Label>
        <Select value={form.category} onValueChange={(v) => handleCategoryChange(v as Category)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {cat}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="image">Image URL</Label>
        <Input
          id="image"
          value={form.image}
          onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))}
          placeholder="https://..."
        />
        {form.image && (
          <div className="relative h-24 w-24 overflow-hidden rounded-lg border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={form.image}
              alt="Preview"
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src = PLACEHOLDER_IMAGES.Other;
              }}
            />
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="threshold">Low stock threshold</Label>
          <Input
            id="threshold"
            type="number"
            min={0}
            value={form.lowStockThreshold}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                lowStockThreshold: Number(e.target.value),
              }))
            }
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sales">Avg daily sales</Label>
          <Input
            id="sales"
            type="number"
            min={0.1}
            step={0.1}
            value={form.averageDailySales}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                averageDailySales: Number(e.target.value),
              }))
            }
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">{product ? "Save changes" : "Add product"}</Button>
      </div>
    </form>
  );
}
