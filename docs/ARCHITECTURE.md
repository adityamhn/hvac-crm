# Architecture — Founder CRM

*Last updated: Milestone 1*

---

## Overview

Single-user, local-first CRM running entirely on macOS. No cloud, no sync, no remote database.

```
┌────────────────────────────────────────��────────┐
│                  macOS (localhost)              │
│                                                 │
│  ┌──────────────┐   HTTP    ┌────────────────┐  │
│  │  Browser     │ ◄──────► │  FastAPI        │  │
│  │  (React SPA) │          │  :8765          │  │
│  └──────────────┘          └───────┬────────┘  │
│                                    │            │
│                             ┌──────▼──────┐     │
│                             │  SQLite     │     │
│                             │  ~/CRM/     │     │
│                             │  data.db    │     │
│                             └─────────────┘     │
│                                                 │
│  (optional) ──► Google Gemini API ──► AI        │
└─────────────────────────────────────────────────┘
```

---

## Components

### Frontend — React + Vite + TypeScript

- Runs in the user's default browser.
- SPA (Single Page Application) — one HTML file, React Router handles page navigation.
- In production: built to `frontend/dist/`, served as static files by FastAPI.
- In development: Vite dev server on port 5173, proxying `/api/*` to FastAPI on 8765.
- State management: React hooks + local state. No Redux. No external state library for M1.
- Styling: Tailwind CSS + shadcn/ui component library (Radix UI primitives).

### Backend — Python + FastAPI + SQLAlchemy

- FastAPI server running on port 8765.
- SQLAlchemy ORM for database access. All models in `backend/models/`.
- Pydantic v2 for request/response validation. All schemas in `backend/schemas/`.
- Alembic for database migrations. Config at `backend/alembic.ini`.
- All AI calls routed through `backend/services/gemini_service.py`.
- Business logic separated into `backend/services/` (not mixed into routers).

### Database — SQLite

- Single file: `~/CRM/data.db`.
- User can back up by copying this file.
- Alembic manages schema evolution — never edit the schema manually.
- WAL mode enabled for better concurrent read performance.
- Foreign key enforcement enabled via PRAGMA.

### Launcher — `start-crm.command`

- Shell script the user double-clicks in Finder.
- Handles first-run setup (venv, npm install, build).
- Runs Alembic migrations on every launch (idempotent).
- Detects if server already running and skips start if so.
- Logs to `~/CRM/logs/server.log`.

---

## Data Flow (Request Lifecycle)

```
User action in browser
  → React component calls api.ts function
    → fetch() to /api/<endpoint>
      → FastAPI router validates with Pydantic schema
        → Router calls SQLAlchemy session
          → SQLite query / write
            → Response serialised by Pydantic
              → JSON back to browser
                → React state update → re-render
```

---

## Directory Structure

```
~/CRM-app/  (this repo)
├── start-crm.command      # Double-click launcher
├── stop-crm.command       # Double-click stopper
├── README.md
├── backend/
│   ├── main.py            # FastAPI app, startup, static file serving
│   ├── database.py        # SQLAlchemy engine, session, Base
│   ├── seed.py            # Database seeder (idempotent)
│   ├── alembic.ini        # Alembic config
│   ├── alembic/           # Migration scripts
│   ├── models/            # SQLAlchemy ORM models
│   ├── schemas/           # Pydantic request/response schemas
│   ├── routers/           # FastAPI route handlers
│   ├── services/          # Business logic (AI, ingestion, style)
│   ├── prompts/           # Gemini prompt templates
│   └── tests/             # Pytest tests
├── frontend/
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Full-page components (one per route)
│   │   ├── lib/           # Utilities and API client
│   │   └── types/         # TypeScript type definitions
│   └── dist/              # Built output (gitignored, served by FastAPI)
└── docs/
    ├── ARCHITECTURE.md    # This file
    ├── SCHEMA.md          # Database schema reference
    ├── AI_PROMPTS.md      # Gemini prompt documentation (M5+)
    ├── USER_GUIDE.md      # End-user feature guide (M8)
    └── DEVELOPMENT.md     # Dev setup + contribution guide (M8)
```

---

## AI Integration (planned, M5+)

All AI calls go through `backend/services/gemini_service.py`. This wrapper:
- Reads the API key from `~/CRM/config.json` (never hardcoded)
- Implements retry with exponential backoff (2 retries, 30s timeout)
- Raises `GeminiUnavailableError` on failure — callers degrade gracefully
- Is mockable in tests via dependency injection

Models used:
- `gemini-2.5-flash` — drafting, extraction, scoring (fast, cheap)
- `gemini-2.5-pro` — weekly style synthesis (higher quality)
- `gemini-2.5-flash` vision mode — screenshot OCR

---

## Security Notes

- No network exposure: server binds to `127.0.0.1` only.
- Gemini API key stored in `~/CRM/config.json` (user's home directory, user-owned file).
- API key never logged, never committed, never sent anywhere except Google.
- SQLite file permissions follow macOS user home directory defaults.
