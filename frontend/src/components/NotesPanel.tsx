/**
 * NotesPanel.tsx — CRUD panel for contact notes.
 * Shows existing notes and allows creating, editing, deleting.
 */

import { useState } from "react";
import { notesApi } from "@/lib/api";
import type { Note, NoteKind } from "@/types";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Edit2, Check, X } from "lucide-react";

interface Props {
  contactId: string;
  notes: Note[];
  onNotesChange: (notes: Note[]) => void;
}

const KIND_LABELS: Record<NoteKind, string> = {
  prep: "Prep",
  debrief: "Debrief",
  thesis: "Thesis",
  misc: "Misc",
};

const KIND_COLORS: Record<NoteKind, string> = {
  prep: "bg-blue-50 text-blue-700",
  debrief: "bg-green-50 text-green-700",
  thesis: "bg-purple-50 text-purple-700",
  misc: "bg-gray-50 text-gray-600",
};

export function NotesPanel({ contactId, notes, onNotesChange }: Props) {
  const [newBody, setNewBody] = useState("");
  const [newKind, setNewKind] = useState<NoteKind>("misc");
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");

  async function handleCreate() {
    if (!newBody.trim()) return;
    setSaving(true);
    try {
      const note = await notesApi.create({ contact_id: contactId, body: newBody.trim(), kind: newKind });
      onNotesChange([note, ...notes]);
      setNewBody("");
      setAdding(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await notesApi.delete(id);
    onNotesChange(notes.filter((n) => n.id !== id));
  }

  async function handleSaveEdit(note: Note) {
    if (!editBody.trim()) return;
    const updated = await notesApi.update(note.id, editBody.trim(), note.kind || "misc");
    onNotesChange(notes.map((n) => (n.id === note.id ? updated : n)));
    setEditingId(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Notes</h3>
        {!adding && (
          <Button variant="ghost" size="sm" onClick={() => setAdding(true)}>
            <Plus className="h-3.5 w-3.5" /> Add note
          </Button>
        )}
      </div>

      {/* New note form */}
      {adding && (
        <div className="rounded-md border p-3 space-y-2 bg-muted/30">
          <Textarea
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            placeholder="Write your note…"
            rows={3}
            autoFocus
          />
          <div className="flex items-center gap-2">
            <Select value={newKind} onValueChange={(v) => setNewKind(v as NoteKind)}>
              <SelectTrigger className="w-28 h-7 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(KIND_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-1.5 ml-auto">
              <Button size="sm" variant="outline" onClick={() => { setAdding(false); setNewBody(""); }}>Cancel</Button>
              <Button size="sm" onClick={handleCreate} disabled={saving || !newBody.trim()}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Notes list */}
      {notes.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground py-3">No notes yet.</p>
      ) : (
        <div className="space-y-2">
          {notes.map((note) => (
            <div key={note.id} className="rounded-md border p-3 group">
              {editingId === note.id ? (
                <div className="space-y-2">
                  <Textarea value={editBody} onChange={(e) => setEditBody(e.target.value)} rows={3} autoFocus />
                  <div className="flex gap-1.5">
                    <Button size="sm" onClick={() => handleSaveEdit(note)}><Check className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" variant="outline" onClick={() => setEditingId(null)}><X className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm whitespace-pre-wrap">{note.body}</p>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                      <button onClick={() => { setEditingId(note.id); setEditBody(note.body); }}
                        className="text-muted-foreground hover:text-foreground p-0.5">
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => handleDelete(note.id)}
                        className="text-muted-foreground hover:text-destructive p-0.5">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    {note.kind && (
                      <span className={`text-xs px-1.5 py-0.5 rounded ${KIND_COLORS[note.kind as NoteKind] || KIND_COLORS.misc}`}>
                        {KIND_LABELS[note.kind as NoteKind] || note.kind}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">{formatDate(note.created_at)}</span>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
