/**
 * CSV reading for product import. Handles quoted fields, commas and line
 * breaks inside quotes, "" escapes, CRLF, a UTF-8 BOM, and semicolon-separated
 * files (Excel in many locales).
 */

import { CATEGORIES, type Category, type ProductInput } from "@/types";

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

type Field = keyof ProductInput;

/** Header names we understand (lower case, without "(ZAR)"-style suffixes). */
const HEADER_ALIASES: Record<string, Field> = {
  name: "name",
  product: "name",
  "product name": "name",
  item: "name",
  sku: "sku",
  barcode: "sku",
  code: "sku",
  "product code": "sku",
  "barcode or product code": "sku",
  category: "category",
  description: "description",
  "cost price": "costPrice",
  cost: "costPrice",
  "buying price": "costPrice",
  "selling price": "sellingPrice",
  price: "sellingPrice",
  "sell price": "sellingPrice",
  quantity: "quantity",
  qty: "quantity",
  stock: "quantity",
  "opening stock": "quantity",
  "current stock": "quantity",
  "in stock": "quantity",
  "minimum stock": "minStock",
  "min stock": "minStock",
  minimum: "minStock",
  min: "minStock",
  supplier: "supplier",
  "lead time": "leadTimeDays",
  "delivery time": "leadTimeDays",
  "expected sales per day": "expectedDailySales",
  "image link": "imageUrl",
  "image url": "imageUrl",
};

export function normaliseHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[_\-/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface MappedImport {
  rows: ProductInput[];
  /** Which file column feeds which field (for showing the owner). */
  columns: { header: string; field: Field | null }[];
  missing: Field[];
}

/** Strip the apostrophe our CSV export adds in front of =, +, - and @. */
function clean(v: string | undefined): string {
  const s = (v ?? "").trim();
  return /^'[=+\-@]/.test(s) ? s.slice(1) : s;
}

function num(v: string | undefined, fallback: number): number {
  const s = clean(v).replace(/[^\d.,-]/g, "");
  if (!s) return fallback;
  // Accept "1 234,50" and "1,234.50".
  const normalised = s.includes(",") && !s.includes(".") ? s.replace(",", ".") : s.replace(/,/g, "");
  const n = Number(normalised);
  return Number.isFinite(n) ? n : NaN;
}

function category(v: string | undefined): Category {
  const s = clean(v).toLowerCase();
  return CATEGORIES.find((c) => c.toLowerCase() === s) ?? "Other";
}

export function mapCsv(table: string[][], defaults: { minStock: number; leadTimeDays: number }): MappedImport {
  const [header = [], ...body] = table;
  const columns = header.map((h) => ({ header: h.trim(), field: HEADER_ALIASES[normaliseHeader(h)] ?? null }));
  const index = new Map<Field, number>();
  columns.forEach((c, i) => {
    if (c.field && !index.has(c.field)) index.set(c.field, i);
  });
  const get = (r: string[], f: Field) => (index.has(f) ? r[index.get(f)!] : undefined);

  const rows: ProductInput[] = body.map((r) => ({
    name: clean(get(r, "name")),
    sku: clean(get(r, "sku")),
    category: category(get(r, "category")),
    description: clean(get(r, "description")),
    costPrice: num(get(r, "costPrice"), NaN),
    sellingPrice: num(get(r, "sellingPrice"), NaN),
    quantity: Math.trunc(num(get(r, "quantity"), 0)),
    minStock: Math.trunc(num(get(r, "minStock"), defaults.minStock)),
    supplier: clean(get(r, "supplier")),
    leadTimeDays: Math.trunc(num(get(r, "leadTimeDays"), defaults.leadTimeDays)),
    expectedDailySales: num(get(r, "expectedDailySales"), 0),
    imageUrl: clean(get(r, "imageUrl")),
  }));

  const required: Field[] = ["name", "sku", "costPrice", "sellingPrice"];
  return { rows, columns, missing: required.filter((f) => !index.has(f)) };
}

/** A starter file with the expected columns and two example rows. */
export const CSV_TEMPLATE = [
  "Name,Barcode,Category,Cost price,Selling price,Quantity,Minimum stock,Supplier,Delivery time (days)",
  "White bread 700g,6001234500017,Bakery,14,19,20,10,Sunrise Bakery,1",
  "Cola 2L,6001234500024,Beverages,19,28,24,12,Coastal Beverages,3",
].join("\n");
