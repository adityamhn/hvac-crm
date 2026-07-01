/**
 * ContactDetailPage.tsx — Full contact detail view.
 *
 * Layout: two-column
 *   Left (wide): Activity timeline + Log Activity button
 *   Right: Contact fields editor + Notes panel + Tags
 *
 * URL: /contacts/:id
 */

import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { contactsApi, activitiesApi, notesApi, directionsApi } from "@/lib/api";
import type { Contact, Activity, Note, PipelineStage, UpdateContactPayload, CRMDirection } from "@/types";
import { parseTags, formatDate, cn } from "@/lib/utils";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { LogActivityModal } from "@/components/LogActivityModal";
import { NotesPanel } from "@/components/NotesPanel";
import { TagInput } from "@/components/TagInput";
import { DirectionMultiSelect } from "@/components/DirectionMultiSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft, ExternalLink, Mail, Phone, Linkedin, MessageSquare, Edit2, Check, X, Trash2
} from "lucide-react";
import { pipelineApi } from "@/lib/api";

const CONTACT_TYPES = ["Sales", "Interview", "Advisor", "Investor"] as const;

export function ContactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [contact, setContact] = useState<Contact | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [allDirections, setAllDirections] = useState<CRMDirection[]>([]);
  const [loading, setLoading] = useState(true);
  const [logOpen, setLogOpen] = useState(false);

  // Inline edit state
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState<UpdateContactPayload>({});
  const [editDirectionIds, setEditDirectionIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      contactsApi.get(id),
      activitiesApi.list(id),
      notesApi.list(id),
      pipelineApi.listStages(),
      contactsApi.allTags(),
      directionsApi.list(),
    ]).then(([c, a, n, s, t, dirs]) => {
      setContact(c);
      setActivities(a);
      setNotes(n);
      setStages(s);
      setAllTags(t.tags);
      setAllDirections(dirs);
      setEditDirectionIds(c.directions.map((d) => d.id));
      setEditData({
        full_name: c.full_name,
        company: c.company || "",
        role: c.role || "",
        email: c.email || "",
        phone: c.phone || "",
        linkedin_url: c.linkedin_url || "",
        contact_type: c.contact_type,
        pipeline_stage: c.pipeline_stage,
        source: c.source || undefined,
        tags: parseTags(c.tags),
        next_step: c.next_step || "",
        next_step_due: c.next_step_due || "",
        value_score: c.value_score ?? undefined,
      });
    }).catch(console.error).finally(() => setLoading(false));
  }, [id]);

  async function handleSaveEdit() {
    if (!contact || !id) return;
    setSaving(true);
    setSaveError(null);
    try {
      // Sanitize: empty strings must become undefined so pydantic doesn't choke on date/int fields
      const payload: UpdateContactPayload = {
        ...editData,
        next_step_due: editData.next_step_due || undefined,
        next_step: editData.next_step || undefined,
        company: editData.company || undefined,
        role: editData.role || undefined,
        email: editData.email || undefined,
        phone: editData.phone || undefined,
        linkedin_url: editData.linkedin_url || undefined,
      };
      await contactsApi.update(id, payload);

      // Diff directions: assign new ones, unassign removed ones.
      const prevIds = contact.directions.map((d) => d.id);
      const toAssign = editDirectionIds.filter((did) => !prevIds.includes(did));
      const toUnassign = prevIds.filter((did) => !editDirectionIds.includes(did));
      await Promise.all([
        ...toAssign.map((did) => directionsApi.assign(id, did)),
        ...toUnassign.map((did) => directionsApi.unassign(id, did)),
      ]);

      const refreshed = await contactsApi.get(id);
      setContact(refreshed);
      setEditing(false);
    } catch (err: any) {
      setSaveError(err.message || "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!contact || !id) return;
    if (!confirm(`Delete ${contact.full_name}? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await contactsApi.delete(id);
      navigate("/contacts");
    } catch (err: any) {
      alert("Delete failed: " + (err.message || "unknown error"));
      setDeleting(false);
    }
  }

  function handleActivityLogged(activity: Activity) {
    setActivities((prev) => [activity, ...prev]);
    setLogOpen(false);
    // Refresh contact to get updated touch_count.
    if (id) contactsApi.get(id).then(setContact).catch(console.error);
  }

  async function handleDeleteActivity(activityId: string) {
    await activitiesApi.delete(activityId);
    setActivities((prev) => prev.filter((a) => a.id !== activityId));
    if (id) contactsApi.get(id).then(setContact).catch(console.error);
  }

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-8 bg-muted rounded animate-pulse" />
        ))}
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Contact not found.</p>
        <Button variant="ghost" className="mt-4" onClick={() => navigate("/contacts")}>
          ← Back
        </Button>
      </div>
    );
  }

  const tags = parseTags(contact.tags);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b px-6 py-4">
        <div className="flex items-start gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/contacts")} className="mt-0.5">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl font-semibold">{contact.full_name}</h1>
              {contact.directions && contact.directions.length > 0
                ? contact.directions.map((d) => (
                    <span
                      key={d.id}
                      className="text-xs px-2 py-0.5 rounded-md border font-medium"
                      style={{
                        backgroundColor: (d.color || "#6366f1") + "20",
                        color: d.color || "#6366f1",
                        borderColor: (d.color || "#6366f1") + "40",
                      }}
                    >
                      {d.name}
                    </span>
                  ))
                : contact.direction && contact.direction !== "Unknown" && (
                    <span className="text-xs px-2 py-0.5 rounded-md bg-muted text-muted-foreground">
                      {contact.direction}
                    </span>
                  )}
              <Badge variant="outline">{contact.contact_type}</Badge>
              <span className="text-sm text-muted-foreground">{contact.pipeline_stage}</span>
              {contact.value_score && (
                <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                  Score: {contact.value_score}/10
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground flex-wrap">
              {contact.company && <span>{contact.company}</span>}
              {contact.role && <span>{contact.role}</span>}
              <span className="flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" />
                {contact.touch_count} touches
              </span>
              {contact.last_touch_at && (
                <span>Last touch: {formatDate(contact.last_touch_at)}</span>
              )}
            </div>

            {/* Quick action links */}
            <div className="flex gap-2 mt-2">
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="text-xs flex items-center gap-1 text-muted-foreground hover:text-foreground">
                  <Mail className="h-3 w-3" /> {contact.email}
                </a>
              )}
              {contact.phone && (
                <a href={`https://wa.me/${contact.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer"
                  className="text-xs flex items-center gap-1 text-muted-foreground hover:text-foreground">
                  <Phone className="h-3 w-3" /> {contact.phone}
                </a>
              )}
              {contact.linkedin_url && (
                <a href={contact.linkedin_url} target="_blank" rel="noopener noreferrer"
                  className="text-xs flex items-center gap-1 text-muted-foreground hover:text-foreground">
                  <Linkedin className="h-3 w-3" /> LinkedIn
                </a>
              )}
            </div>
          </div>

          {/* Edit / Delete buttons */}
          <div className="flex flex-col items-end gap-2 flex-shrink-0 ml-2">
            {editing ? (
              <>
                <div className="flex gap-1">
                  <Button size="sm" onClick={handleSaveEdit} disabled={saving} className="h-8">
                    <Check className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving…" : "Save"}
                  </Button>
                  <Button size="sm" variant="ghost" className="h-8" onClick={() => { setEditing(false); setSaveError(null); }}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
                {saveError && <p className="text-xs text-destructive text-right">{saveError}</p>}
              </>
            ) : (
              <div className="flex gap-1">
                <Button size="sm" variant="outline" className="h-8" onClick={() => setEditing(true)}>
                  <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
                </Button>
                <Button size="sm" variant="ghost" className="h-8 text-destructive hover:text-destructive" onClick={handleDelete} disabled={deleting}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>

          {/* Avatar + touch counter */}
          <div className="flex flex-col items-center gap-1 flex-shrink-0">
            {contact.photo_url ? (
              <img
                src={contact.photo_url}
                alt={contact.full_name}
                className="w-14 h-14 rounded-full object-cover border-2 border-muted"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className={cn(
                "w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold",
                contact.touch_count >= 10 ? "bg-green-100 text-green-700"
                  : contact.touch_count >= 5 ? "bg-amber-100 text-amber-700"
                  : "bg-blue-100 text-blue-700"
              )}>
                {contact.full_name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="text-center">
              <div className={cn(
                "text-lg font-bold tabular-nums",
                contact.touch_count >= 10 ? "text-green-700"
                  : contact.touch_count >= 5 ? "text-amber-700"
                  : "text-blue-700"
              )}>
                {contact.touch_count}
              </div>
              <p className="text-xs text-muted-foreground -mt-0.5">touches</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main content: two columns */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Timeline */}
        <div className="flex-1 overflow-y-auto p-6 border-r">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-medium">Activity Timeline</h2>
            <Button size="sm" onClick={() => setLogOpen(true)}>
              <MessageSquare className="h-3.5 w-3.5" /> Log activity
            </Button>
          </div>
          <ActivityTimeline activities={activities} onDelete={handleDeleteActivity} />
        </div>

        {/* Right: Contact fields + Notes */}
        <div className="w-80 overflow-y-auto p-6">
          <Tabs defaultValue="details">
            <TabsList className="w-full mb-4">
              <TabsTrigger value="details" className="flex-1">Details</TabsTrigger>
              <TabsTrigger value="notes" className="flex-1">Notes ({notes.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="details">
              <h3 className="text-sm font-medium mb-3">Contact details</h3>

              <div className="space-y-3">
                {editing ? (
                  <>
                    <Field label="Full Name">
                      <Input value={editData.full_name || ""} onChange={(e) => setEditData({ ...editData, full_name: e.target.value })} />
                    </Field>
                    <Field label="Company">
                      <Input value={editData.company || ""} onChange={(e) => setEditData({ ...editData, company: e.target.value })} />
                    </Field>
                    <Field label="Role">
                      <Input value={editData.role || ""} onChange={(e) => setEditData({ ...editData, role: e.target.value })} />
                    </Field>
                    <Field label="Email">
                      <Input type="email" value={editData.email || ""} onChange={(e) => setEditData({ ...editData, email: e.target.value })} />
                    </Field>
                    <Field label="Phone (E.164)">
                      <Input value={editData.phone || ""} onChange={(e) => setEditData({ ...editData, phone: e.target.value })} />
                    </Field>
                    <Field label="LinkedIn URL">
                      <Input value={editData.linkedin_url || ""} onChange={(e) => setEditData({ ...editData, linkedin_url: e.target.value })} />
                    </Field>
                    <Field label="Directions">
                      <DirectionMultiSelect
                        allDirections={allDirections}
                        selectedIds={editDirectionIds}
                        onChange={setEditDirectionIds}
                        onCreateNew={async (name) => {
                          const created = await directionsApi.create({ name });
                          setAllDirections((prev) => [...prev, created]);
                          return created;
                        }}
                      />
                    </Field>
                    <Field label="Value Score (1–10)">
                      <Input
                        type="number"
                        min={1}
                        max={10}
                        value={editData.value_score ?? ""}
                        onChange={(e) => setEditData({ ...editData, value_score: e.target.value ? Number(e.target.value) : undefined })}
                        placeholder="1–10"
                      />
                    </Field>
                    <Field label="Type">
                      <Select value={editData.contact_type} onValueChange={(v) => setEditData({ ...editData, contact_type: v as any })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {CONTACT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Pipeline Stage">
                      <Select value={editData.pipeline_stage} onValueChange={(v) => setEditData({ ...editData, pipeline_stage: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {stages.map((s) => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Next Step">
                      <Input value={editData.next_step || ""} onChange={(e) => setEditData({ ...editData, next_step: e.target.value })} placeholder="e.g. Follow up by Friday" />
                    </Field>
                    <Field label="Next Step Due">
                      <Input type="date" value={editData.next_step_due || ""} onChange={(e) => setEditData({ ...editData, next_step_due: e.target.value })} />
                    </Field>
                    <Field label="Tags">
                      <TagInput value={editData.tags || []} onChange={(t) => setEditData({ ...editData, tags: t })} allTags={allTags} />
                    </Field>
                  </>
                ) : (
                  <>
                    <DetailRow label="Company" value={contact.company} />
                    <DetailRow label="Role" value={contact.role} />
                    <DetailRow label="Email" value={contact.email} href={`mailto:${contact.email}`} />
                    <DetailRow label="Phone" value={contact.phone} />
                    <DetailRow label="LinkedIn" value={contact.linkedin_url ? "View profile" : null} href={contact.linkedin_url || undefined} />
                    <DetailRow label="Stage" value={contact.pipeline_stage} />
                    <DetailRow label="Source" value={contact.source} />
                    <DetailRow label="ICP Score" value={contact.icp_score !== null ? `${contact.icp_score}/100` : null} />
                    <DetailRow label="Value Score" value={contact.value_score !== null ? `${contact.value_score}/10` : null} />
                    <DetailRow label="Next Step" value={contact.next_step} />
                    <DetailRow label="Due" value={formatDate(contact.next_step_due)} />
                    {tags.length > 0 && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Tags</p>
                        <div className="flex flex-wrap gap-1">
                          {tags.map((t) => (
                            <span key={t} className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-md">{t}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    <DetailRow label="Added" value={formatDate(contact.created_at)} />
                  </>
                )}
              </div>
            </TabsContent>

            <TabsContent value="notes">
              <NotesPanel contactId={contact.id} notes={notes} onNotesChange={setNotes} />
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <LogActivityModal
        open={logOpen}
        onOpenChange={setLogOpen}
        contactId={contact.id}
        onSuccess={handleActivityLogged}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small helper sub-components
// ---------------------------------------------------------------------------

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function DetailRow({ label, value, href }: { label: string; value: string | null | undefined; href?: string }) {
  if (!value || value === "—") return (
    <div className="flex justify-between items-baseline gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xs text-muted-foreground">—</span>
    </div>
  );

  return (
    <div className="flex justify-between items-baseline gap-2">
      <span className="text-xs text-muted-foreground flex-shrink-0">{label}</span>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer"
          className="text-xs text-primary hover:underline flex items-center gap-0.5 text-right truncate">
          {value} <ExternalLink className="h-2.5 w-2.5 flex-shrink-0" />
        </a>
      ) : (
        <span className="text-xs text-right truncate">{value}</span>
      )}
    </div>
  );
}
