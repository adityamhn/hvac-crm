/**
 * DirectionMultiSelect.tsx — Multi-select for user-defined CRM directions.
 *
 * Shows selected directions as colored badges. Dropdown allows toggling directions
 * and optionally creating new ones inline.
 */

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CRMDirection } from "@/types";

interface Props {
  allDirections: CRMDirection[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  onCreateNew?: (name: string) => Promise<CRMDirection>;
  disabled?: boolean;
}

function directionBadgeStyle(color: string | null) {
  const c = color || "#6366f1";
  return {
    backgroundColor: c + "20",
    color: c,
    borderColor: c + "40",
  };
}

export function DirectionMultiSelect({ allDirections, selectedIds, onChange, onCreateNew, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selected = allDirections.filter((d) => selectedIds.includes(d.id));

  function toggle(id: string) {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  async function handleCreate() {
    if (!newName.trim() || !onCreateNew) return;
    setCreating(true);
    try {
      const created = await onCreateNew(newName.trim());
      onChange([...selectedIds, created.id]);
      setNewName("");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Selected badges + trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "w-full min-h-9 flex flex-wrap items-center gap-1 px-3 py-1.5 rounded-md border text-sm bg-background text-left",
          "hover:border-ring focus:outline-none focus:ring-2 focus:ring-ring",
          disabled && "opacity-50 cursor-not-allowed"
        )}
      >
        {selected.length === 0 ? (
          <span className="text-muted-foreground flex-1">No directions selected…</span>
        ) : (
          selected.map((d) => (
            <span
              key={d.id}
              style={directionBadgeStyle(d.color)}
              className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium"
            >
              {d.name}
              <span
                role="button"
                onClick={(e) => { e.stopPropagation(); toggle(d.id); }}
                className="hover:opacity-70 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </span>
            </span>
          ))
        )}
        <ChevronDown className="h-4 w-4 text-muted-foreground ml-auto flex-shrink-0" />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-md">
          <div className="p-1 max-h-48 overflow-y-auto">
            {allDirections.length === 0 && (
              <p className="px-2 py-1.5 text-xs text-muted-foreground">No directions yet.</p>
            )}
            {allDirections.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => toggle(d.id)}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-sm hover:bg-accent hover:text-accent-foreground"
              >
                <span
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: d.color || "#6366f1" }}
                />
                <span className="flex-1 text-left">{d.name}</span>
                {selectedIds.includes(d.id) && (
                  <span className="text-xs font-medium text-primary">✓</span>
                )}
              </button>
            ))}
          </div>

          {onCreateNew && (
            <div className="border-t p-2 flex gap-1">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleCreate(); }}}
                placeholder="New direction name…"
                className="flex-1 text-xs px-2 py-1 rounded border bg-background focus:outline-none focus:ring-1 focus:ring-ring"
              />
              <button
                type="button"
                onClick={handleCreate}
                disabled={!newName.trim() || creating}
                className="px-2 py-1 rounded bg-primary text-primary-foreground text-xs disabled:opacity-50 flex items-center gap-1"
              >
                <Plus className="h-3 w-3" />
                {creating ? "…" : "Add"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
