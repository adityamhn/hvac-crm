/**
 * types/index.ts — TypeScript type definitions for the Founder CRM frontend.
 * Mirrors backend/schemas/. Keep in sync when schema changes.
 */

// ---------------------------------------------------------------------------
// Pipeline Stage
// ---------------------------------------------------------------------------

export interface PipelineStage {
  id: string;
  name: string;
  order_index: number;
  gate_criteria: string | null;
  is_terminal: boolean;
}

// ---------------------------------------------------------------------------
// Direction (user-defined, many-to-many)
// ---------------------------------------------------------------------------

export interface CRMDirection {
  id: string;
  name: string;
  color: string | null;
  created_at: string;
}

export interface CreateDirectionPayload {
  name: string;
  color?: string;
}

// ---------------------------------------------------------------------------
// Contact
// ---------------------------------------------------------------------------

export type Direction = "D1" | "D2" | "Both" | "Unknown";
export type ContactType = "Interview" | "Sales" | "Advisor" | "Investor";
export type ContactSource = "Apollo" | "LinkedIn" | "Warm-intro" | "Event" | "Other";

export interface Contact {
  id: string;
  full_name: string;
  company: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  direction: Direction | null;
  contact_type: ContactType;
  pipeline_stage: string;
  icp_score: number | null;
  icp_reasoning: string | null;
  source: ContactSource | null;
  tags: string | null;
  notes_summary: string | null;
  touch_count: number;
  last_touch_at: string | null;
  next_step: string | null;
  next_step_due: string | null;
  value_score: number | null;
  photo_url: string | null;
  directions: CRMDirection[];
  created_at: string;
  updated_at: string;
}

export interface ContactListResponse {
  contacts: Contact[];
  total: number;
}

export interface CreateContactPayload {
  full_name: string;
  company?: string;
  role?: string;
  email?: string;
  phone?: string;
  linkedin_url?: string;
  direction?: Direction;
  contact_type: ContactType;
  pipeline_stage?: string;
  source?: ContactSource;
  tags?: string[];
  next_step?: string;
  next_step_due?: string;
  value_score?: number;
}

export interface UpdateContactPayload {
  full_name?: string;
  company?: string;
  role?: string;
  email?: string;
  phone?: string;
  linkedin_url?: string;
  direction?: Direction;
  contact_type?: ContactType;
  pipeline_stage?: string;
  source?: ContactSource;
  tags?: string[];
  next_step?: string;
  next_step_due?: string;
  icp_score?: number;
  icp_reasoning?: string;
  notes_summary?: string;
  value_score?: number;
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

export type ActivityChannel =
  | "email" | "linkedin_message" | "linkedin_connect" | "whatsapp"
  | "call" | "voicemail" | "meeting" | "voice_note" | "loom" | "other";

export type ActivityDirection = "outbound" | "inbound";

export interface Activity {
  id: string;
  contact_id: string;
  channel: ActivityChannel;
  direction: ActivityDirection;
  content: string | null;
  subject: string | null;
  touch_number: number | null;
  occurred_at: string;
  created_at: string;
  source_type: string | null;
}

export interface CreateActivityPayload {
  contact_id: string;
  channel: ActivityChannel;
  direction: ActivityDirection;
  content?: string;
  subject?: string;
  occurred_at?: string;
  next_step_due?: string;
  next_step?: string;
}

// ---------------------------------------------------------------------------
// Note
// ---------------------------------------------------------------------------

export type NoteKind = "prep" | "debrief" | "thesis" | "misc";

export interface Note {
  id: string;
  contact_id: string | null;
  body: string;
  kind: NoteKind | null;
  created_at: string;
}

export interface CreateNotePayload {
  contact_id?: string;
  body: string;
  kind?: NoteKind;
}

// ---------------------------------------------------------------------------
// Template
// ---------------------------------------------------------------------------

export interface Template {
  id: string;
  name: string;
  channel: "email" | "linkedin" | "whatsapp";
  purpose: "cold_outreach" | "follow_up" | "warm_intro" | "meeting_request";
  body: string;
  created_at: string;
}

export interface CreateTemplatePayload {
  name: string;
  channel: string;
  purpose: string;
  body: string;
}

// ---------------------------------------------------------------------------
// Import / Export
// ---------------------------------------------------------------------------

export interface ImportResult {
  created: number;
  skipped: number;
  errors: string[];
}

// ---------------------------------------------------------------------------
// API helpers
// ---------------------------------------------------------------------------

export interface ApiError {
  error: string;
  message: string;
  path: string;
  hint: string;
}

export interface ConfigStatus {
  gemini_configured: boolean;
}
