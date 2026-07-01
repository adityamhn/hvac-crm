/**
 * KanbanBoard.tsx — Drag-and-drop Kanban board for the pipeline view.
 *
 * Uses @dnd-kit/core. Each column represents a pipeline stage. Cards can be
 * dragged between columns to update a contact's pipeline_stage via PATCH.
 *
 * Only shows non-terminal stages in the active board. Terminal stages
 * (Closed-Won, Closed-Lost) are shown as collapsed summary columns.
 */

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useDroppable, useDraggable } from "@dnd-kit/core";
import { contactsApi } from "@/lib/api";
import type { Contact, PipelineStage } from "@/types";
import { cn } from "@/lib/utils";
import { MessageSquare } from "lucide-react";

/** Terminal stages shown as full droppable columns (not collapsed). */
const FULL_COLUMN_TERMINAL = new Set(["Dropped"]);

function directionLabel(contact: Contact): string | null {
  if (contact.directions?.length) {
    return contact.directions.map((d) => d.name).join(", ");
  }
  if (contact.direction && contact.direction !== "Unknown") {
    return contact.direction;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Card component (draggable)
// ---------------------------------------------------------------------------

interface CardProps {
  contact: Contact;
  isDragging?: boolean;
}

function KanbanCard({ contact, isDragging }: CardProps) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: contact.id });
  const dir = directionLabel(contact);

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        "rounded-md border bg-background p-3 cursor-grab active:cursor-grabbing shadow-sm hover:shadow transition-shadow",
        isDragging && "opacity-50"
      )}
    >
      <p className="font-medium text-sm truncate">{contact.full_name}</p>
      {contact.company && (
        <p className="text-xs text-muted-foreground truncate mt-0.5">{contact.company}</p>
      )}
      <div className="flex items-center gap-2 mt-2">
        {dir && (
          <span className="text-xs px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 truncate max-w-[140px]">
            {dir}
          </span>
        )}
        <span className="text-xs text-muted-foreground flex items-center gap-0.5 ml-auto">
          <MessageSquare className="h-3 w-3" />
          {contact.touch_count}
        </span>
      </div>
      {contact.next_step && (
        <p className="text-xs text-muted-foreground mt-1.5 italic line-clamp-1">→ {contact.next_step}</p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Column component (droppable)
// ---------------------------------------------------------------------------

interface ColumnProps {
  stage: PipelineStage;
  contacts: Contact[];
  activeId: string | null;
}

function KanbanColumn({ stage, contacts, activeId }: ColumnProps) {
  const { isOver, setNodeRef } = useDroppable({ id: stage.name });

  return (
    <div className="flex flex-col w-56 flex-shrink-0">
      <div className="flex items-center justify-between mb-2 px-1">
        <span className="text-sm font-medium truncate">{stage.name}</span>
        <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
          {contacts.length}
        </span>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex-1 min-h-[200px] rounded-lg p-2 space-y-2 transition-colors",
          isOver ? "bg-primary/5 border-2 border-primary/30" : "bg-muted/30 border border-transparent"
        )}
      >
        {contacts.map((contact) => (
          <KanbanCard key={contact.id} contact={contact} isDragging={activeId === contact.id} />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------

interface Props {
  contacts: Contact[];
  stages: PipelineStage[];
  onContactUpdated: (contact: Contact) => void;
}

export function KanbanBoard({ contacts, stages, onContactUpdated }: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  // Active pipeline columns + Dropped (full terminal column).
  const activeStages = stages.filter((s) => !s.is_terminal);
  const fullTerminalStages = stages.filter((s) => s.is_terminal && FULL_COLUMN_TERMINAL.has(s.name));
  const collapsedTerminalStages = stages.filter((s) => s.is_terminal && !FULL_COLUMN_TERMINAL.has(s.name));

  function getContactsForStage(stageName: string) {
    return contacts.filter((c) => c.pipeline_stage === stageName);
  }

  function findContactById(id: string) {
    return contacts.find((c) => c.id === id);
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const contact = findContactById(active.id as string);
    if (!contact) return;

    const newStage = over.id as string;
    if (contact.pipeline_stage === newStage) return;

    // Optimistic update.
    onContactUpdated({ ...contact, pipeline_stage: newStage });

    try {
      const updated = await contactsApi.update(contact.id, { pipeline_stage: newStage });
      onContactUpdated(updated);
    } catch {
      // Revert on error.
      onContactUpdated(contact);
    }
  }

  const activeContact = activeId ? findContactById(activeId) : null;

  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e: DragStartEvent) => setActiveId(e.active.id as string)}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {activeStages.map((stage) => (
          <KanbanColumn
            key={stage.id}
            stage={stage}
            contacts={getContactsForStage(stage.name)}
            activeId={activeId}
          />
        ))}

        {fullTerminalStages.map((stage) => (
          <KanbanColumn
            key={stage.id}
            stage={stage}
            contacts={getContactsForStage(stage.name)}
            activeId={activeId}
          />
        ))}

        {/* Other terminal stages (collapsed summary) */}
        <div className="flex gap-4 border-l pl-4 ml-2">
          {collapsedTerminalStages.map((stage) => (
            <div key={stage.id} className="w-44 flex-shrink-0">
              <div className="flex items-center gap-2 mb-2 px-1">
                <span className="text-sm font-medium text-muted-foreground truncate">{stage.name}</span>
                <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                  {getContactsForStage(stage.name).length}
                </span>
              </div>
              <div className="min-h-[80px] rounded-lg p-2 bg-muted/20 border border-dashed border-muted-foreground/20">
                {getContactsForStage(stage.name).slice(0, 3).map((c) => (
                  <p key={c.id} className="text-xs text-muted-foreground truncate py-0.5">{c.full_name}</p>
                ))}
                {getContactsForStage(stage.name).length > 3 && (
                  <p className="text-xs text-muted-foreground">+{getContactsForStage(stage.name).length - 3} more</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <DragOverlay>
        {activeContact && <KanbanCard contact={activeContact} />}
      </DragOverlay>
    </DndContext>
  );
}
