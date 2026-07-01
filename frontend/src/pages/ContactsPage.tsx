/**
 * ContactsPage.tsx — Main contacts list page with search, filters, import/export.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { contactsApi, pipelineApi, directionsApi } from "@/lib/api";
import type { Contact, PipelineStage, CRMDirection } from "@/types";
import { ContactsTable } from "@/components/ContactsTable";
import { AddContactModal } from "@/components/AddContactModal";
import { CsvImportModal } from "@/components/CsvImportModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, X, Upload, Download } from "lucide-react";

const ALL = "__all__";

export function ContactsPage() {
  const navigate = useNavigate();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [total, setTotal] = useState(0);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [allDirections, setAllDirections] = useState<CRMDirection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState(ALL);
  const [directionFilter, setDirectionFilter] = useState(ALL);
  const [typeFilter, setTypeFilter] = useState(ALL);

  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    pipelineApi.listStages().then(setStages).catch(console.error);
    directionsApi.list().then(setAllDirections).catch(console.error);
  }, []);

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await contactsApi.list({
        search: search || undefined,
        stage: stageFilter !== ALL ? stageFilter : undefined,
        direction_id: directionFilter !== ALL ? directionFilter : undefined,
        contact_type: typeFilter !== ALL ? typeFilter : undefined,
        limit: 200,
      });
      setContacts(result.contacts);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contacts.");
    } finally {
      setLoading(false);
    }
  }, [search, stageFilter, directionFilter, typeFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchContacts, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [fetchContacts, search]);

  function handleContactAdded(contact: Contact) {
    setContacts((prev) => [contact, ...prev]);
    setTotal((prev) => prev + 1);
    setAddOpen(false);
  }

  async function handleDelete(contact: Contact) {
    if (!confirm(`Delete ${contact.full_name}? This cannot be undone.`)) return;
    try {
      await contactsApi.delete(contact.id);
      setContacts((prev) => prev.filter((c) => c.id !== contact.id));
      setTotal((prev) => prev - 1);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  function clearFilters() {
    setSearch("");
    setStageFilter(ALL);
    setDirectionFilter(ALL);
    setTypeFilter(ALL);
  }

  const hasActiveFilters = search || stageFilter !== ALL || directionFilter !== ALL || typeFilter !== ALL;

  return (
    <div className="p-6 space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Contacts</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {loading ? "Loading…" : `${total} contact${total !== 1 ? "s" : ""}`}
            {hasActiveFilters && " (filtered)"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" /> Import CSV
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={contactsApi.exportUrl()} download>
              <Download className="h-4 w-4" /> Export
            </a>
          </Button>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Contact
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name, company, email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All stages" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All stages</SelectItem>
            {stages.map((s) => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={directionFilter} onValueChange={setDirectionFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All directions" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All directions</SelectItem>
            {allDirections.map((d) => (
              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="All types" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All types</SelectItem>
            <SelectItem value="Sales">Sales</SelectItem>
            <SelectItem value="Interview">Interview</SelectItem>
            <SelectItem value="Advisor">Advisor</SelectItem>
            <SelectItem value="Investor">Investor</SelectItem>
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
            <X className="h-4 w-4" /> Clear
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {error} — <button className="underline" onClick={fetchContacts}>retry</button>
        </div>
      )}

      <ContactsTable
        contacts={contacts}
        loading={loading}
        onRowClick={(c) => navigate(`/contacts/${c.id}`)}
        onDelete={handleDelete}
      />

      <AddContactModal
        open={addOpen}
        onOpenChange={setAddOpen}
        stages={stages}
        allDirections={allDirections}
        onSuccess={handleContactAdded}
        onDirectionCreated={(d) => setAllDirections((prev) => [...prev, d])}
      />
      <CsvImportModal open={importOpen} onOpenChange={setImportOpen} onSuccess={() => fetchContacts()} />
    </div>
  );
}
