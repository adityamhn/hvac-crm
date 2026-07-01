/**
 * CsvImportModal.tsx — CSV import flow: upload → map columns → preview → import.
 *
 * Parses the CSV file client-side with PapaParse to allow column mapping before
 * sending to the backend. Supports Apollo-compatible exports out of the box.
 */

import { useState, useRef } from "react";
import Papa from "papaparse";
import { contactsApi } from "@/lib/api";
import type { ImportResult } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, CheckCircle, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (result: ImportResult) => void;
}

const CRM_FIELDS = [
  { value: "__skip__", label: "— Skip —" },
  { value: "full_name", label: "Full Name" },
  { value: "company", label: "Company" },
  { value: "role", label: "Role / Title" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "linkedin_url", label: "LinkedIn URL" },
  { value: "direction", label: "Direction (D1/D2)" },
  { value: "contact_type", label: "Contact Type" },
  { value: "pipeline_stage", label: "Pipeline Stage" },
  { value: "source", label: "Source" },
  { value: "tags", label: "Tags" },
  { value: "next_step", label: "Next Step" },
];

// Apollo export → CRM field auto-mapping
const APOLLO_DEFAULTS: Record<string, string> = {
  "First Name": "__first_name__",
  "Last Name": "__last_name__",
  "Title": "role",
  "Company": "company",
  "Email": "email",
  "Work Direct Phone": "phone",
  "Corporate Phone": "phone",
  "Person Linkedin Url": "linkedin_url",
  "LinkedIn URL": "linkedin_url",
};

type Step = "upload" | "map" | "preview" | "result";

export function CsvImportModal({ open, onOpenChange, onSuccess }: Props) {
  const [step, setStep] = useState<Step>("upload");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [isDragging, setIsDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFile(file: File) {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const data = results.data as Record<string, string>[];
        const cols = results.meta.fields || [];
        setHeaders(cols);
        setRows(data);

        // Auto-detect column mapping from Apollo defaults.
        const autoMap: Record<string, string> = {};
        cols.forEach((col) => {
          autoMap[col] = APOLLO_DEFAULTS[col] || "__skip__";
        });
        // Handle Apollo First Name + Last Name → full_name
        if (cols.includes("First Name") && cols.includes("Last Name")) {
          autoMap["First Name"] = "__first_name__";
          autoMap["Last Name"] = "__last_name__";
        }
        setMapping(autoMap);
        setStep("map");
      },
    });
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file?.name.endsWith(".csv")) handleFile(file);
  }

  function applyMapping(rows: Record<string, string>[]): Record<string, string>[] {
    return rows.map((row) => {
      const mapped: Record<string, string> = {};
      const firstNameCol = Object.entries(mapping).find(([, v]) => v === "__first_name__")?.[0];
      const lastNameCol = Object.entries(mapping).find(([, v]) => v === "__last_name__")?.[0];

      if (firstNameCol || lastNameCol) {
        const fn = (firstNameCol ? row[firstNameCol] : "") || "";
        const ln = (lastNameCol ? row[lastNameCol] : "") || "";
        mapped["full_name"] = `${fn} ${ln}`.trim();
      }

      Object.entries(mapping).forEach(([csvCol, crmField]) => {
        if (crmField === "__skip__" || crmField === "__first_name__" || crmField === "__last_name__") return;
        if (crmField && row[csvCol] !== undefined) {
          // Don't overwrite full_name if already set.
          if (crmField === "full_name" && mapped["full_name"]) return;
          mapped[crmField] = row[csvCol] || "";
        }
      });

      return mapped;
    });
  }

  async function handleImport() {
    setImporting(true);
    try {
      const mapped = applyMapping(rows);
      const res = await contactsApi.import(mapped, true);
      setResult(res);
      setStep("result");
      onSuccess(res);
    } catch (err) {
      setResult({ created: 0, skipped: 0, errors: [err instanceof Error ? err.message : "Import failed"] });
      setStep("result");
    } finally {
      setImporting(false);
    }
  }

  function handleClose() {
    setStep("upload");
    setHeaders([]);
    setRows([]);
    setMapping({});
    setResult(null);
    onOpenChange(false);
  }

  const mappedPreview = step === "preview" ? applyMapping(rows.slice(0, 5)) : [];

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import Contacts from CSV</DialogTitle>
          <DialogDescription>
            {step === "upload" && "Drop an Apollo export or any CSV file."}
            {step === "map" && `${rows.length} rows found. Map CSV columns to CRM fields.`}
            {step === "preview" && `Preview of first 5 rows.`}
            {step === "result" && "Import complete."}
          </DialogDescription>
        </DialogHeader>

        {/* Step 1: Upload */}
        {step === "upload" && (
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={cn(
              "border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors",
              isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
            )}
          >
            <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
            <p className="font-medium">Drop CSV file here or click to browse</p>
            <p className="text-sm text-muted-foreground mt-1">Apollo exports are auto-detected</p>
            <input ref={fileRef} type="file" accept=".csv" className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
          </div>
        )}

        {/* Step 2: Map columns */}
        {step === "map" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs font-medium text-muted-foreground px-1">
              <span>CSV Column (sample value)</span>
              <span>Map to CRM field</span>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {headers.map((col) => (
                <div key={col} className="grid grid-cols-2 gap-2 items-center">
                  <div className="text-sm">
                    <span className="font-medium">{col}</span>
                    <span className="text-muted-foreground ml-1 truncate block text-xs">
                      {rows[0]?.[col] || "—"}
                    </span>
                  </div>
                  <Select value={mapping[col] || "__skip__"} onValueChange={(v) => setMapping({ ...mapping, [col]: v })}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CRM_FIELDS.map((f) => (
                        <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                      ))}
                      <SelectItem value="__first_name__">First Name (combine)</SelectItem>
                      <SelectItem value="__last_name__">Last Name (combine)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep("upload")}>Back</Button>
              <Button onClick={() => setStep("preview")}>Preview →</Button>
            </DialogFooter>
          </div>
        )}

        {/* Step 3: Preview */}
        {step === "preview" && (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/50">
                    {["full_name","company","role","email","pipeline_stage"].map((f) => (
                      <th key={f} className="text-left px-3 py-2 font-medium text-muted-foreground">{f}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {mappedPreview.map((row, i) => (
                    <tr key={i} className="border-b">
                      {["full_name","company","role","email","pipeline_stage"].map((f) => (
                        <td key={f} className="px-3 py-2 truncate max-w-[120px]">{row[f] || "—"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground">
              {rows.length} rows will be imported. Duplicates (same email) will be skipped.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep("map")}>Back</Button>
              <Button onClick={handleImport} disabled={importing}>
                {importing ? "Importing…" : `Import ${rows.length} contacts`}
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step 4: Result */}
        {step === "result" && result && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-8 w-8 text-green-500 flex-shrink-0" />
              <div>
                <p className="font-medium">{result.created} contacts imported</p>
                <p className="text-sm text-muted-foreground">{result.skipped} skipped (duplicates or missing name)</p>
              </div>
            </div>
            {result.errors.length > 0 && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm space-y-1">
                <p className="font-medium flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4" /> {result.errors.length} errors
                </p>
                {result.errors.slice(0, 5).map((e, i) => <p key={i} className="text-muted-foreground">{e}</p>)}
              </div>
            )}
            <DialogFooter>
              <Button onClick={handleClose}>Done</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
