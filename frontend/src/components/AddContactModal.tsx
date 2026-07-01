/**
 * AddContactModal.tsx — Modal form for creating a new contact.
 *
 * Features: direction multi-select, value score (1-10), next follow-up date,
 * optional first-touch logging, and all standard contact fields.
 */

import { useState } from "react";
import { contactsApi, activitiesApi, directionsApi } from "@/lib/api";
import type {
  Contact,
  CreateContactPayload,
  PipelineStage,
  CRMDirection,
  ActivityChannel,
  ActivityDirection,
} from "@/types";
import { TagInput } from "@/components/TagInput";
import { DirectionMultiSelect } from "@/components/DirectionMultiSelect";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronDown, ChevronRight } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stages: PipelineStage[];
  allDirections: CRMDirection[];
  onSuccess: (contact: Contact) => void;
  onDirectionCreated?: (direction: CRMDirection) => void;
}

const CONTACT_TYPES = ["Sales", "Interview", "Advisor", "Investor"] as const;
const SOURCES = ["Apollo", "LinkedIn", "Warm-intro", "Event", "Other"] as const;
const CHANNELS: { value: ActivityChannel; label: string }[] = [
  { value: "linkedin_connect", label: "LinkedIn Connect" },
  { value: "linkedin_message", label: "LinkedIn Message" },
  { value: "email", label: "Email" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "call", label: "Call" },
  { value: "meeting", label: "Meeting" },
  { value: "voicemail", label: "Voicemail" },
  { value: "voice_note", label: "Voice Note" },
  { value: "loom", label: "Loom Video" },
  { value: "other", label: "Other" },
];

const defaultForm = (): CreateContactPayload => ({
  full_name: "",
  company: "",
  role: "",
  email: "",
  phone: "",
  linkedin_url: "",
  contact_type: "Sales",
  pipeline_stage: "Prospecting",
  source: undefined,
  next_step: "",
  next_step_due: "",
  value_score: undefined,
});

export function AddContactModal({
  open,
  onOpenChange,
  stages,
  allDirections,
  onSuccess,
  onDirectionCreated,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<CreateContactPayload>(defaultForm());
  const [selectedDirectionIds, setSelectedDirectionIds] = useState<string[]>([]);

  // First touch section
  const [showFirstTouch, setShowFirstTouch] = useState(false);
  const [ftChannel, setFtChannel] = useState<ActivityChannel>("linkedin_connect");
  const [ftDirection, setFtDirection] = useState<ActivityDirection>("outbound");
  const [ftContent, setFtContent] = useState("");
  const [ftDate, setFtDate] = useState(new Date().toISOString().split("T")[0]);

  function set<K extends keyof CreateContactPayload>(key: K, value: CreateContactPayload[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError(null);
  }

  async function handleCreateDirection(name: string): Promise<CRMDirection> {
    const created = await directionsApi.create({ name });
    onDirectionCreated?.(created);
    return created;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.full_name.trim()) {
      setError("Full name is required.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload: CreateContactPayload = {
        full_name: form.full_name.trim(),
        contact_type: form.contact_type,
        pipeline_stage: form.pipeline_stage,
        ...(form.company?.trim() && { company: form.company.trim() }),
        ...(form.role?.trim() && { role: form.role.trim() }),
        ...(form.email?.trim() && { email: form.email.trim() }),
        ...(form.phone?.trim() && { phone: form.phone.trim() }),
        ...(form.linkedin_url?.trim() && { linkedin_url: form.linkedin_url.trim() }),
        ...(form.source && { source: form.source }),
        ...(form.next_step?.trim() && { next_step: form.next_step.trim() }),
        ...(form.next_step_due && { next_step_due: form.next_step_due }),
        ...(form.value_score && { value_score: form.value_score }),
        ...(form.tags?.length && { tags: form.tags }),
      };

      const created = await contactsApi.create(payload);

      // Assign selected directions (M2M).
      for (const id of selectedDirectionIds) {
        await directionsApi.assign(created.id, id);
      }

      // Log first touch if filled in.
      if (showFirstTouch && ftChannel) {
        await activitiesApi.create({
          contact_id: created.id,
          channel: ftChannel,
          direction: ftDirection,
          content: ftContent.trim() || undefined,
          occurred_at: ftDate ? new Date(ftDate).toISOString() : undefined,
        });
      }

      // Re-fetch to get updated touch_count and directions.
      const refreshed = await contactsApi.get(created.id);
      onSuccess(refreshed);
      handleReset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create contact.");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setForm(defaultForm());
    setSelectedDirectionIds([]);
    setShowFirstTouch(false);
    setFtChannel("linkedin_connect");
    setFtDirection("outbound");
    setFtContent("");
    setFtDate(new Date().toISOString().split("T")[0]);
    setError(null);
    onOpenChange(false);
  }

  const activeStages = stages.filter((s) => !s.is_terminal);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Contact</DialogTitle>
          <DialogDescription>
            Required: name and type. Everything else can be filled in later.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Row 1: Name + Company */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="full_name">
                Full Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="full_name"
                placeholder="Priya Shah"
                value={form.full_name}
                onChange={(e) => set("full_name", e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="company">Company</Label>
              <Input
                id="company"
                placeholder="Acme Corp"
                value={form.company}
                onChange={(e) => set("company", e.target.value)}
              />
            </div>
          </div>

          {/* Row 2: Role + Email */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="role">Role / Title</Label>
              <Input
                id="role"
                placeholder="Head of Procurement"
                value={form.role}
                onChange={(e) => set("role", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="priya@acme.com"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </div>
          </div>

          {/* Row 3: Phone + LinkedIn */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone (E.164)</Label>
              <Input
                id="phone"
                placeholder="+447700900000"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="linkedin_url">LinkedIn URL</Label>
              <Input
                id="linkedin_url"
                placeholder="linkedin.com/in/priya"
                value={form.linkedin_url}
                onChange={(e) => set("linkedin_url", e.target.value)}
              />
            </div>
          </div>

          {/* Row 4: Type + Value Score */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>
                Type <span className="text-destructive">*</span>
              </Label>
              <Select
                value={form.contact_type}
                onValueChange={(v) => set("contact_type", v as typeof form.contact_type)}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONTACT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="value_score">Value Score (1–10)</Label>
              <Input
                id="value_score"
                type="number"
                min={1}
                max={10}
                placeholder="e.g. 8"
                value={form.value_score ?? ""}
                onChange={(e) => set("value_score", e.target.value ? Number(e.target.value) : undefined)}
              />
            </div>
          </div>

          {/* Directions */}
          <div className="space-y-1.5">
            <Label>Directions</Label>
            <DirectionMultiSelect
              allDirections={allDirections}
              selectedIds={selectedDirectionIds}
              onChange={setSelectedDirectionIds}
              onCreateNew={handleCreateDirection}
            />
          </div>

          {/* Row 5: Stage + Source */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Pipeline Stage</Label>
              <Select
                value={form.pipeline_stage}
                onValueChange={(v) => set("pipeline_stage", v)}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {activeStages.map((s) => (
                    <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Source</Label>
              <Select
                value={form.source || ""}
                onValueChange={(v) => set("source", v as typeof form.source)}
              >
                <SelectTrigger><SelectValue placeholder="Select source…" /></SelectTrigger>
                <SelectContent>
                  {SOURCES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Tags */}
          <div className="space-y-1.5">
            <Label>Tags</Label>
            <TagInput
              value={form.tags || []}
              onChange={(t) => set("tags", t)}
              placeholder="Add tag…"
            />
          </div>

          {/* Next step + follow-up date */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="next_step">Next Step</Label>
              <Input
                id="next_step"
                placeholder="Send cold email"
                value={form.next_step}
                onChange={(e) => set("next_step", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="next_step_due">Next Follow-up Date</Label>
              <Input
                id="next_step_due"
                type="date"
                value={form.next_step_due ?? ""}
                onChange={(e) => set("next_step_due", e.target.value)}
              />
            </div>
          </div>

          {/* First touch collapsible */}
          <div className="border rounded-md">
            <button
              type="button"
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
              onClick={() => setShowFirstTouch((v) => !v)}
            >
              {showFirstTouch ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              Log first touch (optional)
            </button>
            {showFirstTouch && (
              <div className="px-3 pb-3 space-y-3 border-t pt-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Channel</Label>
                    <Select value={ftChannel} onValueChange={(v) => setFtChannel(v as ActivityChannel)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CHANNELS.map((c) => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Direction</Label>
                    <Select value={ftDirection} onValueChange={(v) => setFtDirection(v as ActivityDirection)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="outbound">Outbound (you sent)</SelectItem>
                        <SelectItem value="inbound">Inbound (they reached out)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ft_date">Date</Label>
                  <Input
                    id="ft_date"
                    type="date"
                    value={ftDate}
                    onChange={(e) => setFtDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ft_content">Notes</Label>
                  <Textarea
                    id="ft_content"
                    value={ftContent}
                    onChange={(e) => setFtContent(e.target.value)}
                    placeholder="What was sent / said…"
                    rows={2}
                  />
                </div>
              </div>
            )}
          </div>

          {error && (
            <p className="text-sm text-destructive rounded-md bg-destructive/10 px-3 py-2">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleReset} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving…" : "Add Contact"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
