/**
 * ContactsTable.tsx — Contacts data table.
 * Columns: Name/Company, Role, Type, Stage, Directions, Score, Touches, Next Follow-up.
 */

import { formatDate, cn } from "@/lib/utils";
import type { Contact } from "@/types";
import { MessageSquare, Calendar, AlertCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  contacts: Contact[];
  loading?: boolean;
  onRowClick?: (contact: Contact) => void;
  onDelete?: (contact: Contact) => void;
}

const STAGE_COLORS: Record<string, string> = {
  Prospecting: "bg-slate-100 text-slate-700",
  Qualified: "bg-indigo-100 text-indigo-700",
  Meeting: "bg-violet-100 text-violet-700",
  Proposal: "bg-orange-100 text-orange-700",
  Negotiation: "bg-amber-100 text-amber-700",
  "Closed-Won": "bg-green-100 text-green-700",
  "Closed-Lost": "bg-red-100 text-red-700",
  Dropped: "bg-gray-100 text-gray-600",
};

const TYPE_COLORS: Record<string, string> = {
  Sales: "bg-blue-50 text-blue-600 border-blue-200",
  Interview: "bg-emerald-50 text-emerald-600 border-emerald-200",
  Advisor: "bg-purple-50 text-purple-600 border-purple-200",
  Investor: "bg-amber-50 text-amber-600 border-amber-200",
};

function scoreColor(score: number | null): string {
  if (!score) return "text-muted-foreground";
  if (score >= 8) return "text-green-600 font-semibold";
  if (score >= 5) return "text-amber-600 font-medium";
  return "text-slate-500";
}

function TouchCounter({ count }: { count: number }) {
  const pct = Math.min(count / 10, 1);
  const color =
    count >= 10 ? "text-green-600"
    : count >= 5 ? "text-amber-600"
    : count >= 1 ? "text-blue-600"
    : "text-muted-foreground";
  return (
    <div className="flex items-center gap-1.5">
      <MessageSquare className={cn("h-3.5 w-3.5", color)} />
      <span className={cn("text-sm font-medium tabular-nums", color)}>{count}</span>
      <div className="w-12 h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", count >= 10 ? "bg-green-500" : count >= 5 ? "bg-amber-500" : "bg-blue-500")}
          style={{ width: `${pct * 100}%` }}
        />
      </div>
    </div>
  );
}

function SkeletonRow() {
  return (
    <tr className="border-b animate-pulse">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-muted rounded w-3/4" />
        </td>
      ))}
    </tr>
  );
}

export function ContactsTable({ contacts, loading = false, onRowClick, onDelete }: Props) {
  if (!loading && contacts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="rounded-full bg-muted p-4 mb-4">
          <MessageSquare className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="font-semibold text-lg mb-1">No contacts yet</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          Add your first contact using the button above, or import a CSV from Apollo.
        </p>
      </div>
    );
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="rounded-md border overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="text-left px-4 py-3 font-medium text-muted-foreground w-52">Name</th>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground">Role</th>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground">Type</th>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground">Stage</th>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground">Directions</th>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground w-14">Score</th>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground">Touches</th>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground">Next Follow-up</th>
            {onDelete && <th className="w-10 px-2 py-3" />}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
            : contacts.map((contact) => {
                const isOverdue = contact.next_step_due
                  ? new Date(contact.next_step_due) < today
                  : false;

                return (
                  <tr
                    key={contact.id}
                    onClick={() => onRowClick?.(contact)}
                    className={cn(
                      "border-b transition-colors",
                      onRowClick ? "cursor-pointer hover:bg-muted/50" : ""
                    )}
                  >
                    {/* Name + Company */}
                    <td className="px-4 py-3">
                      <div className="font-medium truncate max-w-[200px]">{contact.full_name}</div>
                      {contact.company && (
                        <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                          {contact.company}
                        </div>
                      )}
                    </td>

                    {/* Role */}
                    <td className="px-4 py-3 text-muted-foreground truncate max-w-[160px]">
                      {contact.role || "—"}
                    </td>

                    {/* Type */}
                    <td className="px-4 py-3">
                      <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium", TYPE_COLORS[contact.contact_type] || "bg-gray-100 text-gray-600")}>
                        {contact.contact_type}
                      </span>
                    </td>

                    {/* Stage */}
                    <td className="px-4 py-3">
                      <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", STAGE_COLORS[contact.pipeline_stage] || "bg-gray-100 text-gray-600")}>
                        {contact.pipeline_stage}
                      </span>
                    </td>

                    {/* Directions — new M2M system with fallback to old field */}
                    <td className="px-4 py-3">
                      {contact.directions && contact.directions.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {contact.directions.map((d) => (
                            <span
                              key={d.id}
                              className="inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium"
                              style={{
                                backgroundColor: (d.color || "#6366f1") + "20",
                                color: d.color || "#6366f1",
                                borderColor: (d.color || "#6366f1") + "40",
                              }}
                            >
                              {d.name}
                            </span>
                          ))}
                        </div>
                      ) : contact.direction && contact.direction !== "Unknown" ? (
                        <span className="text-xs text-muted-foreground">{contact.direction}</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>

                    {/* Value score */}
                    <td className="px-4 py-3">
                      <span className={cn("tabular-nums text-sm", scoreColor(contact.value_score))}>
                        {contact.value_score ?? "—"}
                      </span>
                    </td>

                    {/* Touch count */}
                    <td className="px-4 py-3">
                      <TouchCounter count={contact.touch_count} />
                    </td>

                    {/* Next follow-up date with overdue highlight */}
                    <td className="px-4 py-3">
                      {contact.next_step_due ? (
                        <div className={cn("flex items-center gap-1.5", isOverdue ? "text-destructive" : "text-muted-foreground")}>
                          {isOverdue ? <AlertCircle className="h-3.5 w-3.5" /> : <Calendar className="h-3.5 w-3.5" />}
                          <span>{formatDate(contact.next_step_due)}</span>
                        </div>
                      ) : contact.next_step ? (
                        <span className="text-xs text-muted-foreground italic truncate max-w-[140px] block">
                          {contact.next_step}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>

                    {onDelete && (
                      <td className="px-2 py-3">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(contact);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
        </tbody>
      </table>
    </div>
  );
}
