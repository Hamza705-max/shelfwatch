"use client";

import { useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { useInventory } from "@/context/inventory-context";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CSV_TEMPLATE, mapCsv, parseCsv, type MappedImport } from "@/lib/csv";
import { MAX_IMPORT_ROWS, ValidationError, prepareImport } from "@/lib/domain";
import { cn } from "@/lib/utils";

const FIELD_LABEL: Record<string, string> = {
  name: "Name",
  sku: "Barcode / code",
  category: "Category",
  description: "Description",
  costPrice: "Cost price",
  sellingPrice: "Selling price",
  quantity: "Quantity",
  minStock: "Minimum stock",
  supplier: "Supplier",
  leadTimeDays: "Delivery time",
  expectedDailySales: "Expected sales per day",
  imageUrl: "Image link",
};

function downloadTemplate() {
  const blob = new Blob([`﻿${CSV_TEMPLATE}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "shelfwatch-products-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

/** Import products from a CSV file: pick a file, check the preview, import the good rows. */
export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <ImportBody onClose={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function ImportBody({ onClose }: { onClose: () => void }) {
  const { products, settings, store, importProducts } = useInventory();
  const [fileName, setFileName] = useState("");
  const [mapped, setMapped] = useState<MappedImport | null>(null);
  const [readError, setReadError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const check = useMemo(() => {
    if (!mapped || mapped.missing.length) return null;
    const result = prepareImport(store?.id ?? "", mapped.rows, products);
    const errorRows = new Map(result.errors.map((e) => [e.row, e.fields]));
    return { result, errorRows };
  }, [mapped, products, store?.id]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setReadError(undefined);
    setMapped(null);
    setFileName(file.name);
    if (file.size > 2 * 1024 * 1024) return setReadError("That file is too big. Split it into files of up to 500 products.");
    try {
      const table = parseCsv(await file.text());
      if (table.length < 2) return setReadError("The file has no product rows under the header.");
      setMapped(
        mapCsv(table, {
          minStock: settings?.defaultMinStock ?? 10,
          leadTimeDays: settings?.defaultLeadTimeDays ?? 3,
        })
      );
    } catch {
      setReadError("Couldn't read that file. Save it as CSV (comma separated) and try again.");
    } finally {
      if (input.current) input.current.value = "";
    }
  };

  const validCount = check?.result.changes.length ?? 0;
  const errorCount = check?.result.errors.length ?? 0;

  const run = async () => {
    if (!mapped || !check || validCount === 0) return;
    // Send only the rows that passed the check.
    const good = mapped.rows.filter((_, i) => !check.errorRows.has(i + 1)).slice(0, MAX_IMPORT_ROWS);
    setBusy(true);
    try {
      const n = await importProducts(good);
      toast.success(`Imported ${n} product${n === 1 ? "" : "s"}`);
      onClose();
    } catch (e) {
      if (e instanceof ValidationError) toast.error(Object.values(e.fields)[0]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogContent
      size="lg"
      title="Import products"
      description="Add many products at once from a spreadsheet saved as CSV (Excel: File → Save As → CSV)."
    >
      <DialogBody className="space-y-5">
        <div className="flex flex-col gap-3 rounded-lg border border-dashed p-4 sm:flex-row sm:items-center">
          <FileSpreadsheet className="size-8 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1 text-[13px]">
            <p className="font-medium">{fileName || "Choose a CSV file"}</p>
            <p className="text-muted-foreground">
              Needs columns for name, barcode, cost price and selling price. Quantity, minimum stock, category, supplier and delivery time are optional.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button size="sm" variant="ghost" onClick={downloadTemplate}>
              <Download /> Template
            </Button>
            <Button size="sm" onClick={() => input.current?.click()}>
              <Upload /> {fileName ? "Choose another" : "Choose file"}
            </Button>
          </div>
          <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </div>

        {readError && (
          <p role="alert" className="rounded-md border border-critical-border bg-critical-soft px-3 py-2 text-[13px] text-critical">{readError}</p>
        )}

        {mapped && mapped.missing.length > 0 && (
          <div role="alert" className="rounded-md border border-critical-border bg-critical-soft px-3 py-2 text-[13px] text-critical">
            The file is missing {mapped.missing.map((f) => FIELD_LABEL[f]).join(", ")}. Add {mapped.missing.length === 1 ? "that column" : "those columns"} (see the template) and try again.
          </div>
        )}

        {mapped && check && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <Badge tone="success" dot>{validCount} ready to import</Badge>
              {errorCount > 0 && <Badge tone="critical" dot>{errorCount} with problems (skipped)</Badge>}
              <span className="text-muted-foreground">
                Columns used: {mapped.columns.filter((c) => c.field).map((c) => FIELD_LABEL[c.field!]).join(", ")}
              </span>
            </div>

            <div className="max-h-[45dvh] overflow-auto rounded-lg border">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Row</th>
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Barcode</th>
                    <th className="px-3 py-2 text-right font-medium">Price</th>
                    <th className="px-3 py-2 text-right font-medium">Qty</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {mapped.rows.slice(0, 200).map((r, i) => {
                    const err = check.errorRows.get(i + 1);
                    return (
                      <tr key={i} className={cn(err && "bg-critical-soft/50")}>
                        <td className="tabular px-3 py-1.5 text-muted-foreground">{i + 1}</td>
                        <td className="max-w-48 truncate px-3 py-1.5">{r.name || "—"}</td>
                        <td className="px-3 py-1.5 font-mono text-xs">{r.sku || "—"}</td>
                        <td className="tabular px-3 py-1.5 text-right">{Number.isFinite(r.sellingPrice) ? r.sellingPrice.toFixed(2) : "—"}</td>
                        <td className="tabular px-3 py-1.5 text-right">{Number.isFinite(r.quantity) ? r.quantity : "—"}</td>
                        <td className="px-3 py-1.5">
                          {err ? (
                            <span className="flex items-center gap-1 text-critical">
                              <AlertTriangle className="size-3.5 shrink-0" /> {Object.values(err)[0]}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-success">
                              <CheckCircle2 className="size-3.5" /> Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {mapped.rows.length > 200 && (
              <p className="text-xs text-muted-foreground">Showing the first 200 of {mapped.rows.length} rows.</p>
            )}
          </>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={run} loading={busy} disabled={!check || validCount === 0}>
          Import {validCount > 0 ? `${validCount} product${validCount === 1 ? "" : "s"}` : "products"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
