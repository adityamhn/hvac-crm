/**
 * lib/api.ts — Typed API client for the Founder CRM backend.
 * All /api/* requests go through here.
 */

import type {
  Activity,
  ConfigStatus,
  Contact,
  ContactListResponse,
  CreateActivityPayload,
  CreateContactPayload,
  CreateDirectionPayload,
  CreateNotePayload,
  CreateTemplatePayload,
  CRMDirection,
  ImportResult,
  Note,
  PipelineStage,
  Template,
  UpdateContactPayload,
} from "@/types";

const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });

  if (!response.ok) {
    let errorDetail = `HTTP ${response.status}`;
    try {
      const body = await response.json();
      errorDetail = body.message || body.detail || errorDetail;
    } catch { /* non-JSON error */ }
    throw new Error(errorDetail);
  }

  if (response.status === 204) return null as T;
  return response.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------

export interface ListContactsParams {
  stage?: string;
  direction?: string;
  direction_id?: string;
  contact_type?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export const contactsApi = {
  list(params: ListContactsParams = {}): Promise<ContactListResponse> {
    const qs = new URLSearchParams();
    if (params.stage) qs.set("stage", params.stage);
    if (params.direction) qs.set("direction", params.direction);
    if (params.direction_id) qs.set("direction_id", params.direction_id);
    if (params.contact_type) qs.set("contact_type", params.contact_type);
    if (params.search) qs.set("search", params.search);
    if (params.limit !== undefined) qs.set("limit", String(params.limit));
    if (params.offset !== undefined) qs.set("offset", String(params.offset));
    const query = qs.toString() ? `?${qs}` : "";
    return request<ContactListResponse>(`/contacts${query}`);
  },

  get(id: string): Promise<Contact> {
    return request<Contact>(`/contacts/${id}`);
  },

  create(payload: CreateContactPayload): Promise<Contact> {
    return request<Contact>("/contacts", { method: "POST", body: JSON.stringify(payload) });
  },

  update(id: string, payload: UpdateContactPayload): Promise<Contact> {
    return request<Contact>(`/contacts/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
  },

  delete(id: string): Promise<null> {
    return request<null>(`/contacts/${id}`, { method: "DELETE" });
  },

  allTags(): Promise<{ tags: string[] }> {
    return request<{ tags: string[] }>("/contacts/tags/all");
  },

  /** Import contacts from a JSON array (parsed from CSV by the frontend). */
  import(contacts: Record<string, string>[], skip_duplicates = true): Promise<ImportResult> {
    return request<ImportResult>("/contacts/import", {
      method: "POST",
      body: JSON.stringify({ contacts, skip_duplicates }),
    });
  },

  /** Returns the CSV download URL (open in same tab to trigger download). */
  exportUrl(): string {
    return `${BASE}/contacts/export`;
  },
};

// ---------------------------------------------------------------------------
// Activities
// ---------------------------------------------------------------------------

export const activitiesApi = {
  list(contact_id: string): Promise<Activity[]> {
    return request<Activity[]>(`/contacts/${contact_id}/activities`);
  },

  create(payload: CreateActivityPayload): Promise<Activity> {
    return request<Activity>("/activities", { method: "POST", body: JSON.stringify(payload) });
  },

  delete(id: string): Promise<null> {
    return request<null>(`/activities/${id}`, { method: "DELETE" });
  },
};

// ---------------------------------------------------------------------------
// Notes
// ---------------------------------------------------------------------------

export const notesApi = {
  list(contact_id: string): Promise<Note[]> {
    return request<Note[]>(`/contacts/${contact_id}/notes`);
  },

  create(payload: CreateNotePayload): Promise<Note> {
    return request<Note>("/notes", { method: "POST", body: JSON.stringify(payload) });
  },

  update(id: string, body: string, kind?: string): Promise<Note> {
    return request<Note>(`/notes/${id}`, { method: "PATCH", body: JSON.stringify({ body, kind }) });
  },

  delete(id: string): Promise<null> {
    return request<null>(`/notes/${id}`, { method: "DELETE" });
  },
};

// ---------------------------------------------------------------------------
// Pipeline stages
// ---------------------------------------------------------------------------

export const pipelineApi = {
  listStages(): Promise<PipelineStage[]> {
    return request<PipelineStage[]>("/pipeline-stages");
  },
};

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export const templatesApi = {
  list(channel?: string, purpose?: string): Promise<Template[]> {
    const qs = new URLSearchParams();
    if (channel) qs.set("channel", channel);
    if (purpose) qs.set("purpose", purpose);
    const q = qs.toString() ? `?${qs}` : "";
    return request<Template[]>(`/templates${q}`);
  },

  create(payload: CreateTemplatePayload): Promise<Template> {
    return request<Template>("/templates", { method: "POST", body: JSON.stringify(payload) });
  },

  update(id: string, payload: Partial<CreateTemplatePayload>): Promise<Template> {
    return request<Template>(`/templates/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
  },

  delete(id: string): Promise<null> {
    return request<null>(`/templates/${id}`, { method: "DELETE" });
  },
};

// ---------------------------------------------------------------------------
// Directions
// ---------------------------------------------------------------------------

export const directionsApi = {
  list(): Promise<CRMDirection[]> {
    return request<CRMDirection[]>("/directions");
  },

  create(payload: CreateDirectionPayload): Promise<CRMDirection> {
    return request<CRMDirection>("/directions", { method: "POST", body: JSON.stringify(payload) });
  },

  delete(id: string): Promise<null> {
    return request<null>(`/directions/${id}`, { method: "DELETE" });
  },

  assign(contactId: string, directionId: string): Promise<null> {
    return request<null>(`/contacts/${contactId}/directions/${directionId}`, { method: "POST" });
  },

  unassign(contactId: string, directionId: string): Promise<null> {
    return request<null>(`/contacts/${contactId}/directions/${directionId}`, { method: "DELETE" });
  },
};

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

export const configApi = {
  status(): Promise<ConfigStatus> {
    return request<ConfigStatus>("/config/status");
  },
};
