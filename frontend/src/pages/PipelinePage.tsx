/**
 * PipelinePage.tsx — Kanban pipeline view with drag-and-drop stage management.
 * URL: /pipeline
 */

import { useState, useEffect } from "react";
import { contactsApi, pipelineApi } from "@/lib/api";
import type { Contact, PipelineStage } from "@/types";
import { KanbanBoard } from "@/components/KanbanBoard";

export function PipelinePage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      contactsApi.list({ limit: 500 }),
      pipelineApi.listStages(),
    ]).then(([{ contacts: c }, s]) => {
      setContacts(c);
      setStages(s);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  function handleContactUpdated(updated: Contact) {
    setContacts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="h-8 w-48 bg-muted rounded animate-pulse mb-6" />
        <div className="flex gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="w-56 h-48 bg-muted rounded-lg animate-pulse flex-shrink-0" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Pipeline</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {contacts.length} contacts · drag cards to advance stages
          </p>
        </div>
      </div>

      <KanbanBoard contacts={contacts} stages={stages} onContactUpdated={handleContactUpdated} />
    </div>
  );
}
