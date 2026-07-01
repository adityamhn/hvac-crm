# Founder CRM — Product Context

> Living reference for what this product is, what's built, and how it's organized.
> **Last updated:** 2026-06-30 (M2 — Core CRM)

---

## What You're Building

**Founder CRM** is a **local-first, single-user CRM** for early-stage founders doing **B2B outreach and customer discovery**. It runs entirely on your Mac — no cloud, no sync, no remote database.

The product is built around a **B2B sales workshop framework**: an 8-stage pipeline, outreach templates, touch tracking (the "10+ touch rule"), and **Directions** — startup theses or market segments you pursue in parallel.

**Default direction (single focus):**
- **AI native agency for contractors**

**Target user:** Mukesh (founder) managing sales prospects, discovery interviews, advisors, and investors.

**Run locally:** Double-click `start-crm.command` → server at `http://localhost:8765` → SQLite at `~/CRM/data.db`.

---

## Architecture (Quick Reference)

| Layer | Stack |
|---|---|
| Frontend | React + Vite + TypeScript, Tailwind + shadcn/ui, React Router |
| Backend | Python FastAPI + SQLAlchemy + Pydantic v2 + Alembic |
| Database | SQLite (`~/CRM/data.db`) |
| AI (planned) | Google Gemini via `backend/services/gemini_service.py` |
| Extension | Chrome MV3 extension in `linkedin-extension/` |

**Single port:** FastAPI serves both `/api/*` and the built React SPA on **8765**. Dev mode: Vite on 5173 proxies API to 8765.

---

## Navigation Map

```
Founder CRM (sidebar)
├── Contacts          /contacts              ✅ Active (default landing)
│   └── Contact Detail /contacts/:id         ✅ Active
├── Pipeline          /pipeline              ✅ Active
├── Dashboard         /dashboard             🚧 Coming soon (disabled in nav)
├── Ingest            /ingest                🚧 Coming soon (disabled in nav)
└── Settings          /settings              ✅ Active
```

**Routes** defined in `frontend/src/App.tsx`. Shell/nav in `frontend/src/components/Layout.tsx`.

---

## Features — Implemented (M2)

### Contacts (`/contacts`)
- Searchable, filterable contact list (by stage, direction, contact type)
- **Delete contact** from list (trash icon per row)
- Columns: name/company, role, type, stage, directions, value score, touch count, next follow-up
- **Add Contact** modal with direction multi-select
- **Import CSV** and **Export CSV**
- Row click → contact detail page

### Contact Detail (`/contacts/:id`)
- Header: name, direction badges, type, stage, value score, touch counter, photo (from LinkedIn)
- Quick links: email, WhatsApp (`wa.me`), LinkedIn
- **Activity timeline** — log outbound/inbound touches across channels
- **Notes panel** — prep, debrief, thesis, misc
- Inline **edit mode** for all contact fields, tags, directions, next step/due date
- Delete contact

### Pipeline (`/pipeline`)
- **Kanban board** with drag-and-drop (`@dnd-kit`)
- 9 workshop stages including **Dropped** (not worth pursuing); Dropped shown as full Kanban column
- Drag card → PATCH contact stage

### Settings (`/settings`)
- **Directions management** — create/delete user-defined directions with colors
- **LinkedIn Chrome Extension** install instructions

### Touch Tracking ("10+ Touch Rule")
- `touch_count` and `last_touch_at` updated on outbound activity creation
- Visual progress in contacts table and detail page (color-coded at 5/10 touches)

### Directions (M2M)
- Replaces legacy single `direction` field (`D1`/`D2`/`Both`/`Unknown`)
- Contacts can have **multiple directions** via `contact_directions` join table
- UI falls back to legacy field for old data

### Value Score
- Manual 1–10 strategic assessment per contact (`value_score`)

### Import / Export
- CSV import with duplicate skipping
- CSV export download

### Message Templates (backend only — no UI yet)
- 5 workshop-aligned templates seeded (cold email D1/D2, warm intro, LinkedIn connect, follow-up)
- API at `/api/templates` — used by future Composer (M3)

---

## LinkedIn Chrome Extension

**Location:** `linkedin-extension/`  
**Name:** Founder CRM — LinkedIn Importer (v1.1)

### What it does
1. Injects an **"Add to CRM"** floating button on `linkedin.com/in/*` profiles
2. Extracts profile data from `document.body.innerText` (no fragile CSS selectors)
3. Shows a **preview panel** for user confirmation
4. POSTs to `http://127.0.0.1:8765/api/linkedin/prefill`
5. Opens the new contact in the CRM in a new tab

### Extracted fields
- Name (from `document.title`)
- Headline, location (header scan)
- Company + role (from Experience section — role never from headline)
- About/bio, education
- Profile photo URL (LinkedIn CDN `licdn.com`)
- LinkedIn URL

### Install
Settings page → Load unpacked → select `~/founder-crm/linkedin-extension/`  
Requires CRM server running on port 8765.

### Backend endpoints
| Endpoint | Purpose |
|---|---|
| `POST /api/linkedin/prefill` | Create contact from extension data |
| `POST /api/linkedin/parse-text` | Parse pasted LinkedIn page text (fallback) |

### Technical notes
- CORS must be `allow_origins=["*"]` — extension runs in LinkedIn origin context
- See `linkedin-extension/LEARNINGS.md` for scraping evolution (v1–v5)

---

## Data Model (Core Entities)

| Entity | Purpose |
|---|---|
| `contacts` | Central record — person, company, pipeline stage, scores, next step |
| `pipeline_stages` | 8 seeded stages with gate criteria |
| `directions` | User-defined startup theses (M2M with contacts) |
| `activities` | Touchpoints — email, LinkedIn, call, meeting, etc. |
| `notes` | Long-form notes (prep, debrief, thesis, misc) |
| `templates` | Outreach message templates |
| `insights` | Problem statements from transcripts (table exists, populated in M5) |

**Contact types:** Sales, Interview, Advisor, Investor  
**Sources:** Apollo, LinkedIn, Warm-intro, Event, Other  
**Pipeline stages:** Prospecting → Qualified → Meeting → Proposal → Negotiation → **Dropped** → Closed-Won / Closed-Lost

---

## API Surface (Implemented Routers)

| Router | Prefix | Key endpoints |
|---|---|---|
| `contacts` | `/api/contacts` | CRUD, list with filters, tags |
| `import_export` | `/api/contacts` | `import`, `export` |
| `directions` | `/api/directions` | CRUD + assign/unassign on contacts |
| `pipeline` | `/api/pipeline-stages` | List stages |
| `activities` | `/api/activities` | Create, list per contact, delete |
| `notes` | `/api/notes` | CRUD per contact |
| `templates` | `/api/templates` | CRUD (no frontend UI yet) |
| `linkedin` | `/api/linkedin` | `prefill`, `parse-text` |
| Meta | `/api/health`, `/api/config/status` | Health + Gemini configured check |

Frontend API client: `frontend/src/lib/api.ts`  
Types mirror backend schemas: `frontend/src/types/index.ts`

---

## Milestone Roadmap

| Milestone | Focus | Status |
|---|---|---|
| **M1** | Contacts + pipeline stages, launcher, SQLite | ✅ Done |
| **M2** | Activities, notes, Kanban, CSV, directions, value score, LinkedIn extension | ✅ Current |
| **M3** | Message Composer (template-based outreach UI) | 🔜 Planned |
| **M4** | Analytics Dashboard (overdue alerts, pipeline metrics) | 🔜 Planned |
| **M5** | Paste-to-ingest, insights extraction, ingestion queue | 🔜 Planned |
| **M6** | AI drafting, ICP scoring (Gemini) | 🔜 Planned |
| **M7** | Style learning (diff AI draft vs sent) | 🔜 Planned |
| **M8** | Custom pipeline stages, user guide, polish | 🔜 Planned |

**AI status:** `gemini_service.py` is a stub. Key in `~/CRM/config.json`. Frontend checks `/api/config/status` for `gemini_configured`.

---

## Key Files

```
founder-crm/
├── start-crm.command / stop-crm.command   # macOS launchers
├── PRODUCT_CONTEXT.md                     # This file
├── backend/
│   ├── main.py                            # FastAPI entry, CORS, SPA serving
│   ├── seed.py                            # Pipeline stages, templates, directions
│   ├── models/                            # SQLAlchemy ORM
│   ├── routers/                           # API route handlers
│   └── services/gemini_service.py         # AI wrapper (stub)
├── frontend/src/
│   ├── App.tsx                            # Routes
│   ├── pages/                             # ContactsPage, ContactDetailPage, PipelinePage, SettingsPage
│   ├── components/                        # UI components + modals
│   └── lib/api.ts                         # Typed API client
├── linkedin-extension/
│   ├── manifest.json
│   ├── content.js                         # Profile scraper + UI injection
│   └── LEARNINGS.md                       # Extension dev notes
└── docs/
    ├── ARCHITECTURE.md
    └── SCHEMA.md
```

---

## Conventions & Gotchas

1. **Empty strings → undefined** before PATCH — pydantic rejects `""` for date/int fields (422)
2. **Directions:** prefer M2M `directions[]` over legacy `direction` text field
3. **Role from LinkedIn:** only from Experience section, never headline
4. **Server binds 127.0.0.1 only** — local security; CORS `*` is safe for extension
5. **Data lives in `~/CRM/`** — db, logs, uploads, exports, config (not in repo)

---

## Changelog

| Date | Update |
|---|---|
| 2026-06-30 | Delete from contacts list; Dropped stage; single direction; Kanban Unknown fix |
| 2026-06-30 | Initial product map from full codebase review (M2 state) |
