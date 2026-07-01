/**
 * ActivityTimeline.tsx — Chronological activity timeline for a contact.
 * Shows all touchpoints with channel icon, direction, content, and touch number.
 */

import { Activity } from "@/types";
import { formatDate, cn } from "@/lib/utils";
import {
  Mail, Linkedin, Phone, MessageSquare, Video, Mic, Users, Voicemail, ArrowUpRight, ArrowDownLeft, Trash2
} from "lucide-react";
import { Button } from "@/components/ui/button";

const CHANNEL_ICON: Record<string, React.ReactNode> = {
  email: <Mail className="h-3.5 w-3.5" />,
  linkedin_message: <Linkedin className="h-3.5 w-3.5" />,
  linkedin_connect: <Linkedin className="h-3.5 w-3.5" />,
  whatsapp: <MessageSquare className="h-3.5 w-3.5" />,
  call: <Phone className="h-3.5 w-3.5" />,
  voicemail: <Voicemail className="h-3.5 w-3.5" />,
  meeting: <Users className="h-3.5 w-3.5" />,
  voice_note: <Mic className="h-3.5 w-3.5" />,
  loom: <Video className="h-3.5 w-3.5" />,
  other: <MessageSquare className="h-3.5 w-3.5" />,
};

const CHANNEL_LABEL: Record<string, string> = {
  email: "Email", linkedin_message: "LinkedIn Message", linkedin_connect: "LinkedIn Connect",
  whatsapp: "WhatsApp", call: "Call", voicemail: "Voicemail",
  meeting: "Meeting", voice_note: "Voice Note", loom: "Loom", other: "Other",
};

interface Props {
  activities: Activity[];
  onDelete?: (id: string) => void;
}

export function ActivityTimeline({ activities, onDelete }: Props) {
  if (activities.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        No activities yet. Log your first touch above.
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {activities.map((a, idx) => (
        <div key={a.id} className="flex gap-3 relative">
          {/* Timeline line */}
          {idx < activities.length - 1 && (
            <div className="absolute left-[18px] top-8 bottom-0 w-px bg-border" />
          )}

          {/* Channel icon bubble */}
          <div className={cn(
            "flex-shrink-0 w-9 h-9 rounded-full border flex items-center justify-center mt-1",
            a.direction === "outbound" ? "bg-primary/10 text-primary border-primary/20" : "bg-muted text-muted-foreground"
          )}>
            {CHANNEL_ICON[a.channel] || CHANNEL_ICON.other}
          </div>

          {/* Content */}
          <div className="flex-1 pb-4 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium">{CHANNEL_LABEL[a.channel]}</span>
              <span className={cn(
                "inline-flex items-center gap-0.5 text-xs",
                a.direction === "outbound" ? "text-primary" : "text-emerald-600"
              )}>
                {a.direction === "outbound"
                  ? <><ArrowUpRight className="h-3 w-3" /> Outbound</>
                  : <><ArrowDownLeft className="h-3 w-3" /> Inbound</>}
              </span>
              {a.touch_number && (
                <span className="text-xs text-muted-foreground">Touch #{a.touch_number}</span>
              )}
              <span className="text-xs text-muted-foreground ml-auto">{formatDate(a.occurred_at)}</span>
            </div>

            {a.subject && (
              <p className="text-sm font-medium text-muted-foreground mt-0.5">"{a.subject}"</p>
            )}
            {a.content && (
              <p className="text-sm text-muted-foreground mt-0.5 line-clamp-3 whitespace-pre-wrap">{a.content}</p>
            )}

            {onDelete && (
              <button
                onClick={() => onDelete(a.id)}
                className="mt-1 text-xs text-muted-foreground hover:text-destructive flex items-center gap-1"
              >
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
