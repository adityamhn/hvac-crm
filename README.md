# Founder CRM

Local-first CRM for early-stage founders doing high-volume B2B outreach.
Built for one person: you.

---

## Quick Start

### New machine / fresh clone

1. **Double-click `setup.command`** — installs deps, builds frontend, copies bundled DB.
2. **Double-click `start-crm.command`** — starts the server and opens the browser.

### Daily use

1. **Double-click `start-crm.command`**
2. CRM opens at `http://localhost:8765`

First setup takes ~2 minutes. Subsequent launches take ~3 seconds.

### Bundled database

The repo includes `data/seed.db` (**~208 KB**) — a snapshot with contacts, activities, and pipeline stages. Setup copies it to `~/CRM/data.db` only if you don't already have one. Your live data stays in `~/CRM/` and is never overwritten on upgrade.

---

## Requirements (one-time setup)

Install these if you don't have them:

```bash
# Homebrew (macOS package manager)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Python 3.11+
brew install python@3.11

# Node.js 18+
brew install node
```

Verify:
```bash
python3 --version  # Should be 3.11+
node --version     # Should be 18+
```

---

## Setup (terminal)

```bash
./scripts/setup.sh
```

Or from scratch on a new Mac:

```bash
git clone <repo-url> founder-crm && cd founder-crm
chmod +x setup.command start-crm.command stop-crm.command scripts/setup.sh
./scripts/setup.sh
```

---

## Your Data

All data lives in `~/CRM/`:

```
~/CRM/
├── data.db          # All your contacts, activities, notes (~208 KB in seed snapshot)
├── config.json      # Your Gemini API key + preferences
├── style_profile.md # Your writing style (auto-learned)
├── uploads/         # Pasted screenshots
├── exports/         # CSV backups
└── logs/            # Server logs
```

**To back up:** Copy `~/CRM/` to anywhere (Dropbox, external drive, etc.).

---

## Adding Your Gemini API Key (optional)

AI features (message drafting, ICP scoring, paste-to-ingest) require a Gemini API key.
The CRM works fully without it — AI features just show a "Configure API key" prompt.

To enable:
1. Get a key at [Google AI Studio](https://aistudio.google.com/)
2. Create `~/CRM/config.json`:
   ```json
   {
     "gemini_api_key": "AIza...",
     "user_name": "Mukesh"
   }
   ```
3. Restart the CRM.

---

## Development (for contributors / tinkering)

Run backend and frontend separately for hot-reload:

```bash
# Terminal 1 — Backend
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/alembic -c alembic.ini upgrade head
.venv/bin/uvicorn main:app --reload --port 8765

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
# Opens at http://localhost:5173 (proxies /api/* to :8765)
```

Run tests:
```bash
# Backend
cd backend
.venv/bin/pytest tests/ -v

# Frontend
cd frontend
npm test
```

---

## Architecture

See `docs/ARCHITECTURE.md` for the full technical overview.

---

## Milestones

| Milestone | Status | Description |
|---|---|---|
| M1 — Foundation | ✅ | Contacts table, Add Contact, pipeline stages |
| M2 — Core CRM | ⬜ | Activities, notes, Kanban, CSV import |
| M3 — Outreach | ⬜ | WhatsApp/email click-to-send, templates |
| M4 — Dashboard | ⬜ | Friday pipeline review metrics |
| M5 — Paste-to-Ingest | ⬜ | Screenshot/transcript → CRM update |
| M6 — AI Drafting | ⬜ | Gemini message drafts in your voice |
| M7 — Style Learning | ⬜ | AI learns and improves from your edits |
| M8 — Polish | ⬜ | Backup, settings, full test coverage |
