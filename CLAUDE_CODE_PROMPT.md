# Project: Founder CRM — Build Specification for Claude Code

> **Read this entire document before writing any code.** This is the source of truth for the project. If anything is ambiguous, ask the user before proceeding. Do not guess on architecture decisions.

---

## 0. Mission

Build a **local-first, single-user CRM** for an early-stage founder running both sales outreach and user discovery interviews. The user is at Entrepreneur First (EF) validating two startup directions (agentic procurement / import-export compliance AI). They do 75–150 outreach touches/week across LinkedIn, WhatsApp, email, cold calls, and in-person events.

This is **not a generic CRM**. It is a hybrid **discovery research + sales pipeline + personal writing coach** tool. Three unique requirements drive the design:

1. **Insight aggregation across conversations** — extract problem statements + industries from every call transcript/chat so the user can pattern-match across their discovery funnel
2. **Style learning loop** — the tool studies how the user writes and gets better at drafting in their voice over time, asking clarifying questions when the user deviates
3. **Paste-to-ingest** — user pastes a chat screenshot or call transcript, the tool figures out who it's about and updates their record

The user is technically literate (Python, PyTorch background) but is not a web developer. They will run this on **macOS**. It must open with one click.

---

## 1. Non-Negotiables

These are hard requirements. Do not substitute alternatives.

1. **Local-only data.** No cloud sync, no remote database. All user data lives in `~/CRM/`. User owns and can back up by copying one folder.
2. **One-click launch.** A `start-crm.command` file on the desktop. Double-click → opens in default browser at `http://localhost:8765`. If server already running, just opens browser. No terminal interaction after initial setup.
3. **SQLite as the single source of truth.** Not JSON files, not IndexedDB. One `.db` file at `~/CRM/data.db`.
4. **Gemini API key stored locally** in `~/CRM/config.json`. Never committed. Never sent anywhere except Google.
5. **Every AI feature must be optional.** The CRM must be fully functional with no API key configured — AI features just become disabled with a clear "Add Gemini API key to enable" message.
6. **macOS compatibility confirmed end-to-end.** The launcher, Python paths, browser opening — all tested on macOS specifically.
7. **Graceful degradation.** If Gemini is down, the app stays usable. If the network is down, everything non-AI still works.

---

## 2. Tech Stack (Locked)

| Layer | Choice | Reason |
|---|---|---|
| Backend | Python 3.11+ with FastAPI | Clean, async, auto-generates OpenAPI docs |
| Database | SQLite via SQLAlchemy + Alembic (migrations) | Portable, analytics-friendly, single-file backup |
| Frontend | React + Vite + TypeScript | Kanban, charts, paste handling need component framework |
| Styling | Tailwind CSS + shadcn/ui | Professional look with minimal effort |
| Charts | Recharts | Native React, sufficient for pipeline analytics |
| Drag-drop | `@dnd-kit/core` | Kanban board |
| AI | `google-generativeai` Python SDK | Gemini 2.5 Flash for most tasks, 2.5 Pro for synthesis, Gemini Vision for screenshot OCR |
| Server | Uvicorn | Runs FastAPI locally |
| Testing | Pytest (backend) + Vitest (frontend) | Standard choices |
| Packaging | Plain Python venv + `start-crm.command` launcher | No Electron needed — browser-based is simpler and smaller |

**Do not introduce other libraries without asking first.** No Next.js, no Electron, no Docker, no Redis, no Celery. Keep dependencies minimal.

---

## 3. Folder Structure

```
~/CRM/                          # User data (created on first run)
├── data.db                     # SQLite
├── config.json                 # API keys, preferences
├── style_profile.md            # Human-readable style learning file
├── uploads/                    # Pasted screenshots
├── exports/                    # CSV backups
└── logs/                       # App logs

~/CRM-app/                      # The application code (what you build)
├── start-crm.command           # macOS launcher (double-click this)
├── README.md                   # Setup + usage
├── backend/
│   ├── main.py                 # FastAPI entry
│   ├── database.py             # SQLAlchemy setup
│   ├── models/                 # ORM models
│   ├── schemas/                # Pydantic schemas
│   ├── routers/                # API endpoints
│   ├── services/               # Business logic
│   │   ├── gemini_service.py
│   │   ├── ingestion_service.py
│   │   ├── style_service.py
│   │   └── analytics_service.py
│   ├── prompts/                # All Gemini prompts as separate files
│   │   ├── draft_cold_email.txt
│   │   ├── extract_from_transcript.txt
│   │   ├── extract_from_screenshot.txt
│   │   ├── icp_score.txt
│   │   ├── stale_deal_nudge.txt
│   │   └── style_observation.txt
│   ├── alembic/                # Migrations
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── lib/
│   │   └── types/
│   ├── package.json
│   └── vite.config.ts
└── docs/
    ├── ARCHITECTURE.md
    ├── SCHEMA.md
    ├── AI_PROMPTS.md
    ├── USER_GUIDE.md
    └── DEVELOPMENT.md
```

---

## 4. Data Model (Schema)

All times in ISO 8601 UTC. All IDs are UUIDs (string).

### `contacts`
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | UUID |
| full_name | TEXT NOT NULL | |
| company | TEXT | |
| role | TEXT | |
| email | TEXT | |
| phone | TEXT | E.164 format preferred for wa.me |
| linkedin_url | TEXT | |
| direction | TEXT | 'D1' / 'D2' / 'Both' / 'Unknown' |
| contact_type | TEXT NOT NULL | 'Interview' / 'Sales' / 'Advisor' / 'Investor' |
| pipeline_stage | TEXT NOT NULL | FK to pipeline_stages.name, default 'Prospecting' |
| icp_score | INTEGER | 0–100, null if not scored |
| icp_reasoning | TEXT | Gemini's rationale |
| source | TEXT | 'Apollo' / 'LinkedIn' / 'Warm-intro' / 'Event' / 'Other' |
| tags | TEXT | JSON array |
| notes_summary | TEXT | Latest AI-generated summary for quick glance |
| touch_count | INTEGER DEFAULT 0 | |
| last_touch_at | TIMESTAMP | |
| next_step | TEXT | Free text |
| next_step_due | DATE | |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### `activities`
Every touchpoint lives here. Powers the 10+ Touch Rule counter and timeline.
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | |
| contact_id | TEXT FK | |
| channel | TEXT NOT NULL | 'email' / 'linkedin_message' / 'linkedin_connect' / 'whatsapp' / 'call' / 'voicemail' / 'meeting' / 'voice_note' / 'loom' / 'other' |
| direction | TEXT NOT NULL | 'outbound' / 'inbound' |
| content | TEXT | Message body, call summary, etc. |
| subject | TEXT | For emails |
| touch_number | INTEGER | Derived: count of outbound for this contact at time of logging |
| occurred_at | TIMESTAMP NOT NULL | |
| created_at | TIMESTAMP | |
| source_type | TEXT | 'manual' / 'click_to_whatsapp' / 'click_to_email' / 'paste_screenshot' / 'paste_transcript' |
| raw_input | TEXT | If from paste, store the original |

### `notes`
Long-form notes separate from activities (user's own thoughts, meeting prep, etc.)
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | |
| contact_id | TEXT FK | Nullable — notes can be standalone |
| body | TEXT NOT NULL | |
| kind | TEXT | 'prep' / 'debrief' / 'thesis' / 'misc' |
| created_at | TIMESTAMP | |

### `insights`
Extracted problem statements + industry signals from conversations. **This is the research layer.**
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | |
| contact_id | TEXT FK | |
| activity_id | TEXT FK | |
| problem_statement | TEXT | Verbatim or paraphrased pain point |
| industry | TEXT | Normalized (use enum list, extend as needed) |
| role_of_speaker | TEXT | E.g., "Head of Procurement" |
| direction_relevance | TEXT | 'D1' / 'D2' / 'Both' / 'Neither' |
| confidence | REAL | 0–1, Gemini's confidence |
| extracted_at | TIMESTAMP | |

### `pipeline_stages`
Seeded with the 7-stage workshop framework. User-editable later.
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | |
| name | TEXT UNIQUE NOT NULL | |
| order_index | INTEGER | |
| gate_criteria | TEXT | Description of exit gate |
| is_terminal | BOOLEAN | True for Closed-Won / Closed-Lost |

**Seed data:**
1. Prospecting — "Valid contact info + ICP fit confirmed"
2. Contacted — "1st touch sent via Email/LinkedIn/Call"
3. Qualified — "Response received + Pain/Need acknowledged"
4. Meeting — "Call held + Problem validated + Next step set"
5. Proposal — "Pricing/Scope sent + Stakeholders aligned"
6. Negotiation — "Verbal Yes + Procurement/Legal started"
7. Closed-Won — "Contract signed + Payment details secured" (terminal)
8. Closed-Lost — "Archived" (terminal)

### `templates`
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | |
| name | TEXT | |
| channel | TEXT | 'email' / 'linkedin' / 'whatsapp' |
| purpose | TEXT | 'cold_outreach' / 'follow_up' / 'warm_intro' / 'meeting_request' |
| body | TEXT | With `{placeholder}` syntax |
| created_at | TIMESTAMP | |

Seed with workshop-aligned templates (see Section 8).

### `style_observations`
Feeds the style learning file.
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | |
| original_draft | TEXT | What Gemini produced |
| final_sent | TEXT | What user actually sent |
| diff_summary | TEXT | Gemini's analysis of the change |
| user_explanation | TEXT | User's answer when asked "why this change?" — nullable |
| pattern_tag | TEXT | Gemini-assigned: 'tone' / 'length' / 'cta_style' / 'hook_preference' / etc. |
| created_at | TIMESTAMP | |

### `ingestion_queue`
Temporary holding for pasted content being processed.
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | |
| input_type | TEXT | 'screenshot' / 'transcript' / 'manual_text' |
| raw_content | TEXT | |
| image_path | TEXT | If screenshot |
| status | TEXT | 'pending' / 'processing' / 'matched' / 'needs_disambiguation' / 'confirmed' / 'failed' |
| suggested_contact_id | TEXT | |
| candidate_contact_ids | TEXT | JSON array if ambiguous |
| extracted_json | TEXT | Gemini output |
| user_decision | TEXT | 'accepted' / 'created_new_contact' / 'reassigned' |
| created_at | TIMESTAMP | |

---

## 5. Milestones (Build in This Order)

**Rule:** Each milestone ends with a working, tested, committed state. The user sees it running, approves, then you proceed. Do not combine milestones.

### Milestone 1 — Foundation & Hello World
**Goal:** User can double-click `start-crm.command`, browser opens, sees a contacts table (empty) and can add their first contact manually.

Deliverables:
- Full folder structure created
- `start-crm.command` script (see Section 9 for exact behavior)
- `requirements.txt` with pinned versions
- SQLAlchemy models for `contacts` + `pipeline_stages` only
- Alembic migration initialized with first migration
- FastAPI app with `GET /api/contacts`, `POST /api/contacts`, `GET /api/pipeline-stages`
- React app that shows contacts in a table and has an "Add Contact" form
- Seed script that populates the 8 pipeline stages
- `README.md` with setup instructions for macOS (Homebrew check, Python install hint, Node install hint)
- `docs/ARCHITECTURE.md` initial draft
- `docs/SCHEMA.md` initial draft
- Pytest runs (even if just 2 smoke tests pass)

**Stop here. Confirm user sees it working.**

### Milestone 2 — Core CRM
**Goal:** User can manage contacts through the full pipeline manually.

- All tables from Section 4 created (except `style_observations`, `ingestion_queue` — those come later)
- Contact detail page: timeline of activities, notes list, fields editor
- Kanban view (drag contacts between stages)
- Table view with filters (by stage, direction, type, tag, next_step_due)
- Global search (fuzzy match on name/company/email)
- Tag system (autocomplete, multi-select)
- Notes CRUD on contact detail page
- Activity logging UI (manual "Log activity" modal)
- CSV import (Apollo-compatible): drag CSV file → map columns → preview → import
- CSV export
- Pytest coverage ≥ 70% for backend

### Milestone 3 — Multi-channel Outreach
**Goal:** User can send via WhatsApp/email/LinkedIn with one click and it auto-logs.

- WhatsApp click-to-send:
  - Button on contact: "Send WhatsApp"
  - Opens modal with message composer (templates available)
  - On "Send" → opens `https://wa.me/{phone}?text={encoded_message}` in new tab
  - **Simultaneously** creates an `activities` row with channel='whatsapp', direction='outbound', content=the message
  - Phone validation: must be E.164, show helper
- Email click-to-send:
  - Same pattern with `mailto:{email}?subject={s}&body={b}`
  - Logs the activity
- LinkedIn quick-add:
  - Paste LinkedIn URL field on contact form
  - "Open LinkedIn" button → opens URL in new tab
  - "Log LinkedIn message" button → modal to log what was sent
- Touch counter visible on every contact card (big number)
- "10+ Touch Rule" progress bar (workshop concept)
- Templates management page (CRUD)
- Placeholder substitution engine: `{first_name}`, `{company}`, `{trigger_event}`, etc.

### Milestone 4 — Analytics Dashboard (Friday Review)
**Goal:** User can do their 30-min Friday pipeline review in the app.

The dashboard reproduces the workshop's "Pipeline Review Rhythm" exactly:

- **Pipeline Velocity** card (avg days from Contacted → Closed-Won, with week-over-week delta)
- **Active Deals** card (count, split by direction D1/D2)
- **Missing Next Steps** card (red, lists contacts in mid-stages with no `next_step_due`)
- **Deal Freshness** chart: bars for <7 days / 14 days / 30+ days since last touch
- **Priority Actions** checklist (contacts needing reply, overdue next steps)
- **Conversion Funnel** visualization: stage volume + % conversion to next stage
- **Touch Distribution** histogram: how many contacts are at 1, 2, 3... touches
- **Zombie Detection**: one-click "Close Lost" on contacts stuck in a mid-stage >30 days with no meeting
- **Insights Panel** (preview of Milestone 5 data): top 5 problem statements by frequency this week, top 5 industries
- All cards respect a date range filter (default: all time)

### Milestone 5 — Paste-to-Ingest (THE differentiator feature)
**Goal:** User pastes a chat screenshot or call transcript, tool figures out the rest.

This is the most complex milestone. Build carefully.

- New "Ingest" tab in nav
- Single page with:
  - Paste area (accepts: text paste, image paste via clipboard, file drop)
  - "Process" button
- Backend pipeline:
  1. **Image path:** save to `~/CRM/uploads/`, send to Gemini Vision with `prompts/extract_from_screenshot.txt`
  2. **Text path:** send directly to Gemini with `prompts/extract_from_transcript.txt`
  3. Gemini returns structured JSON: `{speakers: [...], date_hint, content_summary, problems_mentioned: [...], industries_mentioned: [...], role_hints: [...]}`
  4. Try to match each speaker to an existing contact by name (fuzzy) + company
  5. If exactly one confident match → show confirmation UI
  6. If multiple candidates → show disambiguation UI ("Is this Sunny Saini [Apple] or Sunny Saini [Microsoft]?")
  7. If no match → offer "Create new contact with extracted info"
- On user confirm:
  - Create `activities` row (channel inferred: 'call' for transcripts, 'whatsapp' or 'linkedin_message' for screenshots based on Gemini's read of the UI chrome)
  - Create `insights` rows for each problem statement + industry, linked to contact + activity
  - Update contact's `notes_summary`
  - Update contact's `direction` if Gemini flags relevance to D1/D2
- UI requirements:
  - Preview pane shows extracted entities before commit
  - User can edit any field before confirming
  - All raw inputs retained in `ingestion_queue` for audit

**Gemini prompts:** see Section 7. Treat them as critical code — version them.

### Milestone 6 — AI Message Drafting
**Goal:** User clicks "Draft with AI" on any contact and gets a message that follows their workshop framework + their personal style.

- On contact detail page, new "Draft message" button (per channel)
- Modal asks: purpose (cold / follow-up / warm intro / meeting ask), channel, any specific trigger to reference
- Backend calls Gemini with:
  - System prompt containing the workshop framework (see `prompts/draft_cold_email.txt`)
  - Contact context (role, company, direction, prior activities, notes)
  - User's `style_profile.md` contents
  - Last 3 messages user sent (for style reference)
  - Requested purpose
- Response: draft message + rationale ("Used Observation→Pain→Outcome→Soft CTA structure. Kept subject 5 words per your preference.")
- User edits freely → clicks "Send via [channel]" → triggers the Milestone 3 flow
- **Critical:** save original draft + final sent to `style_observations`

Workshop framework rules to encode in the prompt:
- Subject: ≤7 words, lowercase, boring (no marketing fluff)
- Hook: about them, specific observation
- Problem: agitate their pain, show understanding
- Proof: outcome-driven, metric-focused
- Soft CTA: "Open to?" or "Worth a chat?" — never "30 min"
- Max 125 words
- No "I hope you are well"
- "Sent from my iPhone" trick as signature option

Also build in this milestone:
- ICP scoring: on new contact creation, Gemini scores against D1/D2 ICP (user configures ICP in Settings first; see Section 8)
- Stale deal nudge: cron-like endpoint `/api/nudges` returns suggested actions for deals >10 days without touch, using Gemini to suggest channel + angle

### Milestone 7 — Style Learning Loop
**Goal:** The CRM gets better at writing like the user, visibly.

- Every time a user edits an AI draft, diff is computed and stored
- Background job (runs on startup + after every 5 sends):
  - Analyze recent `style_observations`
  - Extract patterns: "user consistently shortens subject lines", "user replaces 'Open to seeing?' with 'Worth 15 min?'"
  - Append findings to `~/CRM/style_profile.md` under timestamped section
- Clarification prompt:
  - When a diff shows a *consistent* but unexplained pattern (3+ similar edits), queue a clarification question
  - Show on dashboard: "I noticed you often swap 'Our product' for 'We'. Is that a tone choice or a specific rule?"
  - User's answer stored in `style_observations.user_explanation` and reflected in style_profile.md
- Style profile page in app:
  - Renders `style_profile.md`
  - User can manually edit (it's their file)
  - "Reset" option with backup-before-reset

### Milestone 8 — Polish, Testing, Documentation
**Goal:** Production-ready for daily use.

- Backup: "Export full database" button → creates timestamped zip in `~/CRM/exports/`
- Settings page:
  - Gemini API key (with test button)
  - Default direction (D1/D2)
  - ICP definitions for D1 and D2 (user fills in Company / Buyer / Pain / Trigger / Qualification — workshop format)
  - Preferred channels in order
  - Style profile reset
  - Data folder path
- Error handling pass: every Gemini call has retry + fallback, every DB write is transactional
- Loading states everywhere
- Empty states with helpful CTAs
- Keyboard shortcuts (at minimum: `n` for new contact, `/` for search, `g p` for pipeline)
- Full test suite: backend ≥80%, frontend critical paths covered
- All docstrings + inline comments finalized
- `docs/` folder complete
- `USER_GUIDE.md` walks through all features with screenshots

---

## 6. Code Quality Requirements

The user is not a web developer. They will come back to this code in 6 months and need to understand it. Every file you write is a letter to future-them.

### Documentation standards
- **Every file** starts with a docstring: what it does, why it exists, what calls it, what it calls.
- **Every function** has a docstring (Google style for Python, JSDoc for TS): purpose, params, returns, raises, example.
- **Every non-obvious line** has an inline comment explaining *why*, not what. E.g.,
  ```python
  # Fuzzy match threshold is 0.85 because names from Apollo often have extra whitespace
  # and title-case inconsistencies. Tested on 50 real samples — see tests/test_matching.py
  MATCH_THRESHOLD = 0.85
  ```
- **Every module** has a header comment block explaining its role in the architecture.
- **Every Gemini prompt** is in its own file in `backend/prompts/` with a comment block explaining inputs, expected outputs, failure modes.

### Testing standards
- No feature is "done" without tests. Write tests alongside code, not after.
- Unit tests for pure functions (fuzzy matching, placeholder substitution, analytics calculations).
- Integration tests for API endpoints (use FastAPI TestClient with in-memory SQLite).
- Gemini calls must be mockable — wrap every call in a service function that can be monkey-patched.
- Frontend: test critical user flows (add contact, move stage, send WhatsApp, paste ingest).
- Every bug fix starts with a failing test that reproduces the bug.

### Self-review checklist (run before declaring a milestone complete)
1. Does this match the spec in this document?
2. Does every new file have a header comment?
3. Does every function have a docstring?
4. Have I added/updated schema docs?
5. Have I added/updated the architecture doc?
6. Do all tests pass?
7. Does the app still launch cleanly with `start-crm.command`?
8. Have I added sample data or clear empty states so the user sees something meaningful on first open?
9. Did I introduce any new dependencies? If so, did I ask first?
10. Is there any TODO I'm leaving? If yes, file an issue comment `# TODO(milestone-N):` with context.

### Git discipline
- Commit after each working feature within a milestone
- Commit messages: `[M3] feat: add WhatsApp click-to-send with auto-log` format
- Never commit `~/CRM/` contents. Add to `.gitignore`.
- Never commit `config.json` or any API key.
- Tag each milestone completion: `v0.1-m1`, `v0.2-m2`, etc.

---

## 7. Gemini Prompt Engineering Requirements

Each prompt lives in its own file in `backend/prompts/`. Use structured outputs (JSON mode) wherever possible.

### `draft_cold_email.txt`
Inputs:
- Contact JSON (name, role, company, direction, recent_activities)
- Style profile markdown
- Last 3 messages user sent (examples)
- Purpose (cold / follow-up / warm-intro / meeting-ask)
- Optional trigger event

System prompt encodes the workshop framework:
```
You are drafting an outbound message in the user's voice. Follow these rules:

STRUCTURE (Cold Email):
1. Subject: 3-7 words, lowercase, boring, no marketing fluff.
2. Hook (about THEM): specific observation or trigger event. Never "I hope you're well."
3. Problem (agitate the pain): describe a problem they likely have. Show you understand their world.
4. Proof (outcome-driven): relevant case study focusing on a metric, not a feature.
5. Soft CTA (low friction): "Open to?" or "Worth a chat?" — never ask for 30 minutes.

CONSTRAINTS:
- Max 125 words in the body.
- Short sentences. Mobile-readable.
- No jargon. No "synergy", "leverage", "revolutionize".
- Every sentence must earn its place. No filler.

VOICE:
[Inject style_profile.md contents here]

EXAMPLES (last 3 messages the user actually sent):
[Inject examples]

OUTPUT FORMAT (JSON):
{
  "subject": "...",
  "body": "...",
  "rationale": "Short explanation of choices made."
}
```

### `extract_from_transcript.txt`
Input: raw transcript text.
Output JSON:
```json
{
  "speakers": [{"name": "...", "role_hint": "...", "company_hint": "..."}],
  "date_hint": "YYYY-MM-DD or null",
  "summary": "2-3 sentences",
  "problems_mentioned": [
    {"statement": "verbatim or close paraphrase", "speaker": "name", "industry_context": "..."}
  ],
  "industries_mentioned": ["string"],
  "direction_relevance": {"D1": 0.0-1.0, "D2": 0.0-1.0, "reasoning": "..."},
  "next_step_suggested": "string or null"
}
```

Prompt must instruct: extract *problems* not *solutions*, stay faithful to the speaker's words, don't invent information, mark confidence low when ambiguous.

### `extract_from_screenshot.txt`
Vision prompt. Same output schema as transcript. Additional fields:
- `platform_detected`: "whatsapp" / "linkedin" / "imessage" / "email" / "unknown"
- `chat_participants`: [{name, is_user}] — the user is always one side of the conversation

### `icp_score.txt`
Inputs: contact JSON + user's ICP definitions (from settings).
Output:
```json
{
  "d1_score": 0-100,
  "d1_reasoning": "...",
  "d2_score": 0-100,
  "d2_reasoning": "...",
  "best_direction": "D1" | "D2" | "Both" | "Neither",
  "missing_info": ["fields that would improve the score"]
}
```

### `stale_deal_nudge.txt`
Input: contact + full activity history.
Output: 3 suggested next touches with channel + angle + sample opener.

### `style_observation.txt`
Input: original Gemini draft + user's final sent version.
Output:
```json
{
  "diff_summary": "...",
  "pattern_tag": "tone|length|cta|hook|vocabulary|structure",
  "observation": "Single sentence capturing the pattern",
  "confidence": 0-1,
  "needs_clarification": boolean,
  "clarification_question": "If confidence < 0.7 and pattern is new, generate a question to ask the user."
}
```

### Model selection policy
- **Gemini 2.5 Flash** for: drafting, extraction, scoring (fast, cheap)
- **Gemini 2.5 Pro** for: weekly style synthesis job, complex disambiguation
- **Gemini Vision (2.5 Flash vision)** for: screenshot parsing
- All calls have: 2 retries with exponential backoff, 30s timeout, graceful fallback message to user.

---

## 8. Seed Content

On first launch, seed the database with:

### Pipeline stages
(See Section 4 — 8 stages)

### Email templates
**Template: Cold email — D1 Procurement**
```
Subject: question on supplier vetting

Hi {first_name},

Saw {company} scaled to {employee_count} heads this year — usually when procurement teams hit that size, supplier vetting becomes the bottleneck.

Most procurement leads I speak with spend 6+ hours per new supplier on due diligence. Three of them now use an agent that does first-pass vetting in 20 minutes.

Worth a quick chat?

Mukesh
```

**Template: Cold email — D2 Compliance**
```
Subject: ISF filing question

Hi {first_name},

Noticed {company} imports from {origin_country} — the $5K-per-violation ISF penalties have been hitting importers like you hard this year.

Helped a similar-size importer automate their ISF + HTS classification and cut broker fees 40%.

Open to a 10-min call?

Mukesh
```

**Template: Warm intro forwardable blurb**
```
"Hey {mutual_name}, saw you know {target_first_name} at {target_company}. I'm building {one_line_pitch} — helped {similar_company} achieve {outcome}. Any chance you'd forward this?

Forwardable blurb:
Hi {target_first_name}, {my_name} is building {thing} to solve {problem}. They helped {proof_point}. Worth a chat?"
```

**Template: LinkedIn connect note (300 char max)**
```
{first_name} — saw your {trigger}. Building {thing} for {problem} — would value your read on whether this matches what you see at {company}. No pitch.
```

**Template: Follow-up — value add (not "just checking in")**
```
{first_name} — came across {relevant_article_or_data} and thought of your point about {their_pain_from_last_convo}. Worth noting.

Still curious if {specific_question_about_their_situation}.
```

### Default `style_profile.md`
```markdown
# Style Profile — {user_name}

This file captures how you write, learned over time. Edit freely — your changes train the AI.

Last updated: {date}

## Tone
(To be learned)

## Subject lines
(To be learned)

## Calls to action
(To be learned)

## Vocabulary preferences
(To be learned)

## Things to avoid
- "I hope you are well"
- "Just checking in"
- "Synergy" / "leverage" / "revolutionize"
- Asking for "30 minutes" as CTA

## Signature conventions
(To be learned)

---

## Observations log
(Auto-appended — oldest at bottom)
```

### ICP placeholder (user fills in Settings on first run)
Settings page presents the workshop's "Define Your ICP" form — Company / Buyer / Pain / Trigger / Where to Find Them / Qualification — for both D1 and D2.

---

## 9. The Launcher Script (`start-crm.command`)

This is what the user double-clicks. Behavior:

```bash
#!/bin/bash
# start-crm.command — One-click launcher for Founder CRM
# Double-click this file in Finder to start.

set -e
cd "$(dirname "$0")"

# --- 1. Ensure ~/CRM directory exists ---
mkdir -p ~/CRM/uploads ~/CRM/exports ~/CRM/logs

# --- 2. Python environment ---
if [ ! -d "backend/.venv" ]; then
  echo "First-time setup: creating Python environment..."
  python3 -m venv backend/.venv
  backend/.venv/bin/pip install --upgrade pip
  backend/.venv/bin/pip install -r backend/requirements.txt
fi

# --- 3. Frontend build (only if not built) ---
if [ ! -d "frontend/dist" ]; then
  echo "First-time setup: building frontend..."
  cd frontend
  npm install
  npm run build
  cd ..
fi

# --- 4. Run migrations ---
backend/.venv/bin/alembic -c backend/alembic.ini upgrade head

# --- 5. Check if server already running on 8765 ---
if lsof -i:8765 >/dev/null 2>&1; then
  echo "Server already running. Opening browser..."
  open http://localhost:8765
  exit 0
fi

# --- 6. Start server in background, open browser ---
echo "Starting CRM server..."
nohup backend/.venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8765 > ~/CRM/logs/server.log 2>&1 &
sleep 2
open http://localhost:8765

echo "CRM is running at http://localhost:8765"
echo "Logs: ~/CRM/logs/server.log"
echo "To stop: run 'stop-crm.command' or close this terminal window."
```

Also create `stop-crm.command` that kills the process on port 8765.

After creating, `chmod +x` both files.

FastAPI serves the React `dist/` as static files on `/` — so there's one server, one port, one URL. No CORS juggling.

---

## 10. First-Run Experience

On the very first launch (database empty):
1. Show a welcome screen: "Welcome. Let's take 5 minutes to set you up."
2. Step 1: Enter Gemini API key (with a "Skip for now" option)
3. Step 2: Define your ICP for D1 and D2 (the workshop format)
4. Step 3: Import existing contacts (Apollo CSV or skip)
5. Step 4: Show the main dashboard with empty-state CTAs

Save onboarding state in `config.json` so it doesn't re-appear.

---

## 11. Error Handling & Logging

- All exceptions caught at router level, returned as structured JSON errors.
- All Gemini failures surface in-app with: what failed, what to try, "Retry" button.
- Every request logged to `~/CRM/logs/server.log` with timestamp, endpoint, latency, user action summary.
- Frontend errors caught by global ErrorBoundary, offers "Copy error + context" for user to paste to Claude Code when debugging.
- **Never** silently swallow an error. Either handle and log, or surface it.

---

## 12. What You (Claude Code) Must Do Before Writing Code

1. Read this entire document twice. Confirm understanding.
2. Ask the user any clarifying questions **before** generating code. Specifically check:
   - Preferred folder name / project name
   - Any specific Apollo CSV column mappings from their current export
   - Initial ICP definitions for D1 and D2 (you can draft from their workshop notes and confirm)
3. Create the folder structure and stub files first. Get alignment on layout.
4. Proceed milestone by milestone. Pause at each milestone boundary for user confirmation.
5. After each milestone, write a short **progress report** covering: what was built, what was tested, known limitations, what's next.

---

## 13. What Success Looks Like

At the end of Milestone 8, the user should be able to:

- Double-click an icon on their desktop → CRM opens in 3 seconds
- Import 200 Apollo contacts, have them ICP-scored in under 2 minutes
- Paste a 10-minute call transcript → get a full contact timeline update with problems tagged to industries in under 30 seconds
- Draft a cold email in their voice via a button → edit → send via their email client with one click → activity auto-logged
- Open the Friday dashboard and see exactly what the workshop diagram shows: velocity, freshness, zombies, priority actions
- View a "Discovery Insights" tab showing: "Across 34 conversations in D1, top problems are: (1) supplier vetting time — 18 mentions, (2) contract negotiation bottleneck — 11 mentions, (3) quality inspection cost — 9 mentions"
- Read their own `style_profile.md` and recognize themselves in it

If the user has to touch the terminal after initial setup, we failed. If they have to remember CLI commands, we failed. If the AI produces drafts that don't sound like them after 20 sends, we failed.

---

## Appendix A — References to the User's Workshop

This CRM encodes the following frameworks from a B2B sales workshop the user attended. Your prompts and UI copy should use this language so it feels familiar:

- **The 7-Stage Pipeline** (CRM + Pipeline Architecture slide)
- **The 10+ Touch Rule** — "Most founders give up here (2 touches). Accumulate 10+ touchpoints per prospect."
- **Touch point values**: Email=1, LI Connect=1, LI Message=1, Call=1, Voice Note=1, Loom Video=1
- **The Giving Up Zone** vs **High Response Zone**
- **Pipeline Review Rhythm**: Scan All Opps → Identify Blockers → Advance or Close → Refresh Next Actions → Kill Zombies (30 min/week)
- **Deadly Founder Traps**: Free Pilot Death Spiral, Saying Yes to Everyone, Build First Sell Later, Avoiding Money Talks, No Follow-Up System, Features Not Outcomes, Founder-Dependent, Analysis Paralysis
- **Cold Email Anatomy**: 7-word subject, Hook about THEM, Agitate Pain, Outcome-Driven Proof, Low-Friction Soft CTA
- **Warm vs Cold Decision Tree**: Check 2nd Degree Connections first → Forwardable Blurb if warm, Trigger-Based Sequence if cold
- **The ICP Canvas**: Company / Buyer / Pain / Trigger / Where to Find / Qualification

Surface these terms in the UI. They make the app feel like it was built *for* this user, because it was.

---

**End of specification.**

If any section of this is unclear, ask before you write a single line of code. Your first message to the user should be your understanding summary + any clarifying questions. Your second message (after answers) can begin Milestone 1.
