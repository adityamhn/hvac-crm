/**
 * SettingsPage.tsx — Manage user-defined directions and app settings.
 */

import { useState, useEffect } from "react";
import { directionsApi } from "@/lib/api";
import type { CRMDirection } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Plus } from "lucide-react";

const DEFAULT_COLORS = [
  "#6366f1", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6",
  "#06b6d4", "#f97316", "#84cc16", "#ec4899", "#14b8a6",
];

export function SettingsPage() {
  const [directions, setDirections] = useState<CRMDirection[]>([]);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(DEFAULT_COLORS[0]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    directionsApi.list()
      .then(setDirections)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const created = await directionsApi.create({ name: newName.trim(), color: newColor });
      setDirections((prev) => [...prev, created]);
      setNewName("");
      setNewColor(DEFAULT_COLORS[directions.length % DEFAULT_COLORS.length]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create direction.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await directionsApi.delete(id);
      setDirections((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete direction.");
    }
  }

  return (
    <div className="p-6 max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage directions and app preferences.</p>
      </div>

      {/* Directions management */}
      <section className="space-y-4">
        <h2 className="font-medium text-base border-b pb-2">Directions</h2>
        <p className="text-sm text-muted-foreground">
          Directions represent your startup theses or market segments. Each contact can have multiple directions.
        </p>

        {loading ? (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-10 bg-muted rounded animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {directions.map((d) => (
              <div key={d.id} className="flex items-center gap-3 p-3 rounded-md border bg-card">
                <span
                  className="w-4 h-4 rounded-full flex-shrink-0"
                  style={{ backgroundColor: d.color || "#6366f1" }}
                />
                <span className="flex-1 text-sm font-medium">{d.name}</span>
                <span
                  className="text-xs px-2 py-0.5 rounded-md border"
                  style={{
                    backgroundColor: (d.color || "#6366f1") + "20",
                    color: d.color || "#6366f1",
                    borderColor: (d.color || "#6366f1") + "40",
                  }}
                >
                  {d.name}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                  onClick={() => handleDelete(d.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}

            {directions.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center border rounded-md">
                No directions yet. Create your first one below.
              </p>
            )}
          </div>
        )}

        {/* Create new direction */}
        <form onSubmit={handleCreate} className="flex items-end gap-3 pt-2">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="new_dir_name">New direction name</Label>
            <Input
              id="new_dir_name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. D3 — HR Tech"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new_dir_color">Color</Label>
            <input
              id="new_dir_color"
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="h-9 w-16 rounded-md border cursor-pointer"
            />
          </div>
          <Button type="submit" disabled={!newName.trim() || creating}>
            <Plus className="h-4 w-4" />
            {creating ? "Adding…" : "Add"}
          </Button>
        </form>

        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}
      </section>

      {/* LinkedIn Chrome Extension instructions */}
      <section className="space-y-3">
        <h2 className="font-medium text-base border-b pb-2">LinkedIn Chrome Extension</h2>
        <p className="text-sm text-muted-foreground">
          Add contacts directly from LinkedIn profiles with one click.
        </p>
        <ol className="text-sm space-y-1 list-decimal list-inside text-muted-foreground">
          <li>Open Chrome → <code className="text-xs bg-muted px-1 py-0.5 rounded">chrome://extensions</code></li>
          <li>Enable <strong>Developer mode</strong> (top-right toggle)</li>
          <li>Click <strong>Load unpacked</strong></li>
          <li>Select the <code className="text-xs bg-muted px-1 py-0.5 rounded">~/founder-crm/linkedin-extension/</code> folder</li>
          <li>Visit any LinkedIn profile — an <strong>Add to CRM</strong> button appears bottom-right</li>
        </ol>
        <p className="text-xs text-muted-foreground">
          The CRM server must be running at localhost:8765 for the extension to work.
        </p>
      </section>
    </div>
  );
}
