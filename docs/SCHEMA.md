# Database Schema — Founder CRM

*Last updated: Milestone 1*

Database: SQLite at `~/CRM/data.db`
Managed by: Alembic (see `backend/alembic/versions/`)

---

## Tables in This Milestone

### `pipeline_stages`

Seeded with 8 stages from the B2B sales workshop. User-editable in M8.

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | TEXT | NO | UUID primary key |
| name | TEXT | NO | Unique stage name; used as FK in contacts.pipeline_stage |
| order_index | INTEGER | NO | Display order (0 = leftmost in Kanban) |
| gate_criteria | TEXT | YES | Description of what defines a contact at this stage |
| is_terminal | BOOLEAN | NO | True for Closed-Won and Closed-Lost |

**Seed data:**

| # | Name | Gate Criteria |
|---|---|---|
| 0 | Prospecting | Valid contact info + ICP fit confirmed |
| 1 | Contacted | 1st touch sent via Email/LinkedIn/Call |
| 2 | Qualified | Response received + Pain/Need acknowledged |
| 3 | Meeting | Call held + Problem validated + Next step set |
| 4 | Proposal | Pricing/Scope sent + Stakeholders aligned |
| 5 | Negotiation | Verbal Yes + Procurement/Legal started |
| 6 | Closed-Won *(terminal)* | Contract signed + Payment details secured |
| 7 | Closed-Lost *(terminal)* | Archived |

---

### `contacts`

Central entity. Every outreach action links back here.

| Column | Type | Nullable | Notes |
|---|---|---|---|
| id | TEXT | NO | UUID primary key |
| full_name | TEXT | NO | Display name |
| company | TEXT | YES | |
| role | TEXT | YES | Job title |
| email | TEXT | YES | |
| phone | TEXT | YES | E.164 format preferred (e.g., +447700900000) |
| linkedin_url | TEXT | YES | Full profile URL |
| direction | TEXT | YES | 'D1' / 'D2' / 'Both' / 'Unknown' |
| contact_type | TEXT | NO | 'Interview' / 'Sales' / 'Advisor' / 'Investor' |
| pipeline_stage | TEXT | NO | References pipeline_stages.name (soft FK) |
| icp_score | INTEGER | YES | 0–100, Gemini-assigned (M6+) |
| icp_reasoning | TEXT | YES | Gemini rationale (M6+) |
| source | TEXT | YES | 'Apollo' / 'LinkedIn' / 'Warm-intro' / 'Event' / 'Other' |
| tags | TEXT | YES | JSON array: '["tag1","tag2"]' |
| notes_summary | TEXT | YES | AI-generated relationship summary (M5+) |
| touch_count | INTEGER | NO | Count of outbound activities. Updated on activity creation (M2+) |
| last_touch_at | DATETIME | YES | Timestamp of most recent outbound touch (M2+) |
| next_step | TEXT | YES | Free-text description of next planned action |
| next_step_due | DATE | YES | Date for next step. Powers overdue alerts (M4+) |
| created_at | DATETIME | NO | UTC |
| updated_at | DATETIME | NO | UTC, auto-updated |

**Indexes:** pipeline_stage, direction, contact_type, updated_at

---

## Tables Planned (Future Milestones)

### `activities` (M2)
Every touchpoint. Powers the 10+ Touch Rule counter and timeline.

### `notes` (M2)
Long-form notes separate from activities.

### `insights` (M5)
Problem statements extracted from transcripts/screenshots.

### `templates` (M3)
Outreach message templates with placeholder syntax.

### `style_observations` (M7)
Diff between AI draft and final sent message. Feeds style learning.

### `ingestion_queue` (M5)
Temporary holding for pasted content being processed.

---

## Conventions

- All IDs: UUID4 strings (TEXT).
- All timestamps: UTC, stored as DATETIME.
- Tags: JSON array string. Parse in application code with `json.loads()`.
- Booleans: SQLite stores as 0/1 INTEGER; SQLAlchemy maps to Python bool.
- Direction values: Exactly 'D1', 'D2', 'Both', 'Unknown' — case-sensitive.
- Stage names: Exactly as seeded — case-sensitive.

## Migration Commands

```bash
# Apply all pending migrations (run by launcher automatically)
alembic -c backend/alembic.ini upgrade head

# Create a new migration after model changes
alembic -c backend/alembic.ini revision --autogenerate -m "add activities table"

# Roll back one migration
alembic -c backend/alembic.ini downgrade -1
```
