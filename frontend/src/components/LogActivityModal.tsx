/**
 * LogActivityModal.tsx — Modal for manually logging a touchpoint activity.
 *
 * Used from the contact detail page. Logs the activity and calls onSuccess
 * with the updated contact so the touch counter refreshes immediately.
 */

import { useState } from "react";
import { activitiesApi } from "@/lib/api";
import type { Activity, ActivityChannel, ActivityDirection } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contactId: string;
  onSuccess: (activity: Activity) => void;
}

const CHANNELS: { value: ActivityChannel; label: string }[] = [
  { value: "email", label: "Email" },
  { value: "linkedin_message", label: "LinkedIn Message" },
  { value: "linkedin_connect", label: "LinkedIn Connect" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "call", label: "Call" },
  { value: "voicemail", label: "Voicemail" },
  { value: "meeting", label: "Meeting" },
  { value: "voice_note", label: "Voice Note" },
  { value: "loom", label: "Loom Video" },
  { value: "other", label: "Other" },
];

export function LogActivityModal({ open, onOpenChange, contactId, onSuccess }: Props) {
  const [channel, setChannel] = useState<ActivityChannel>("email");
  const [direction, setDirection] = useState<ActivityDirection>("outbound");
  const [content, setContent] = useState("");
  const [subject, setSubject] = useState("");
  const [nextFollowup, setNextFollowup] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const activity = await activitiesApi.create({
        contact_id: contactId,
        channel,
        direction,
        content: content.trim() || undefined,
        subject: subject.trim() || undefined,
        next_step_due: nextFollowup || undefined,
        next_step: nextStep.trim() || undefined,
      });
      onSuccess(activity);
      handleReset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log activity.");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setChannel("email");
    setDirection("outbound");
    setContent("");
    setSubject("");
    setNextFollowup("");
    setNextStep("");
    setError(null);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Log Activity</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Channel</Label>
              <Select value={channel} onValueChange={(v) => setChannel(v as ActivityChannel)}>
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
              <Select value={direction} onValueChange={(v) => setDirection(v as ActivityDirection)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="outbound">Outbound (you sent)</SelectItem>
                  <SelectItem value="inbound">Inbound (they replied)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {channel === "email" && (
            <div className="space-y-1.5">
              <Label htmlFor="subject">Subject</Label>
              <Input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Email subject" />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="content">Notes / Content</Label>
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What was said, key outcomes, next steps…"
              rows={3}
            />
          </div>

          {/* Next follow-up */}
          <div className="grid grid-cols-2 gap-3 pt-1 border-t">
            <div className="space-y-1.5">
              <Label htmlFor="next_followup">Next Follow-up Date</Label>
              <Input
                id="next_followup"
                type="date"
                value={nextFollowup}
                onChange={(e) => setNextFollowup(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="next_step_log">Next Step</Label>
              <Input
                id="next_step_log"
                value={nextStep}
                onChange={(e) => setNextStep(e.target.value)}
                placeholder="e.g. Send follow-up email"
              />
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleReset} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Saving…" : "Log Activity"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
