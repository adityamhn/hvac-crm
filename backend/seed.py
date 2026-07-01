"""
seed.py — Populate the database with initial data on first launch.

Role in architecture:
    Idempotent seeder. Called from main.py's startup event. Safe to run
    multiple times — checks for existence before inserting.

What this seeds:
    1. Pipeline stages — the 8-stage workshop framework
    2. Email templates — workshop-aligned outreach templates

What calls this:
    - main.py startup event (via seed_initial_data)

What this calls:
    - database.SessionLocal
    - models.PipelineStage, models.Template
"""

import logging
import uuid
from datetime import datetime, timezone

from database import SessionLocal
from models.contact import Contact, PipelineStage
from models.direction import Direction
from models.template import Template

logger = logging.getLogger(__name__)

NOW = datetime.now(timezone.utc).replace(tzinfo=None)

# ---------------------------------------------------------------------------
# Pipeline stage seed data — from the B2B sales workshop framework.
# ---------------------------------------------------------------------------

PRIMARY_DIRECTION_NAME = "AI native agency for contractors"
PRIMARY_DIRECTION_ID = "dir-00000000-0001-0000-0000-000000000001"

INITIAL_DIRECTIONS = [
    {"id": PRIMARY_DIRECTION_ID, "name": PRIMARY_DIRECTION_NAME, "color": "#6366f1"},
]

PIPELINE_STAGES = [
    {"name": "Prospecting", "order_index": 0, "gate_criteria": "Valid contact info + first touch sent (email, LinkedIn, or call)", "is_terminal": False},
    {"name": "Qualified",   "order_index": 1, "gate_criteria": "Response received + Pain/Need acknowledged", "is_terminal": False},
    {"name": "Meeting",     "order_index": 2, "gate_criteria": "Call held + Problem validated + Next step set", "is_terminal": False},
    {"name": "Proposal",    "order_index": 3, "gate_criteria": "Pricing/Scope sent + Stakeholders aligned", "is_terminal": False},
    {"name": "Negotiation", "order_index": 4, "gate_criteria": "Verbal Yes + Procurement/Legal started", "is_terminal": False},
    {"name": "Dropped",     "order_index": 5, "gate_criteria": "Not worth pursuing — archived from active pipeline", "is_terminal": True},
    {"name": "Closed-Won",  "order_index": 6, "gate_criteria": "Contract signed + Payment details secured", "is_terminal": True},
    {"name": "Closed-Lost", "order_index": 7, "gate_criteria": "Archived", "is_terminal": True},
]

# ---------------------------------------------------------------------------
# Email/LinkedIn template seed data — workshop-aligned outreach templates.
# ---------------------------------------------------------------------------

TEMPLATES = [
    {
        "name": "Cold email — D1 Procurement AI",
        "channel": "email",
        "purpose": "cold_outreach",
        "body": (
            "Subject: question on supplier vetting\n\n"
            "Hi {first_name},\n\n"
            "Saw {company} scaled to {employee_count} heads this year — usually when procurement teams hit that size, supplier vetting becomes the bottleneck.\n\n"
            "Most procurement leads I speak with spend 6+ hours per new supplier on due diligence. Three of them now use an agent that does first-pass vetting in 20 minutes.\n\n"
            "Worth a quick chat?\n\n"
            "Mukesh"
        ),
    },
    {
        "name": "Cold email — D2 Compliance AI",
        "channel": "email",
        "purpose": "cold_outreach",
        "body": (
            "Subject: ISF filing question\n\n"
            "Hi {first_name},\n\n"
            "Noticed {company} imports from {origin_country} — the $5K-per-violation ISF penalties have been hitting importers like you hard this year.\n\n"
            "Helped a similar-size importer automate their ISF + HTS classification and cut broker fees 40%.\n\n"
            "Open to a 10-min call?\n\n"
            "Mukesh"
        ),
    },
    {
        "name": "Warm intro — forwardable blurb",
        "channel": "email",
        "purpose": "warm_intro",
        "body": (
            "Hey {mutual_name}, saw you know {target_first_name} at {target_company}. "
            "I'm building {one_line_pitch} — helped {similar_company} achieve {outcome}. "
            "Any chance you'd forward this?\n\n"
            "Forwardable blurb:\n"
            "Hi {target_first_name}, {my_name} is building {thing} to solve {problem}. "
            "They helped {proof_point}. Worth a chat?"
        ),
    },
    {
        "name": "LinkedIn connect note",
        "channel": "linkedin",
        "purpose": "cold_outreach",
        "body": (
            "{first_name} — saw your {trigger}. Building {thing} for {problem} — "
            "would value your read on whether this matches what you see at {company}. No pitch."
        ),
    },
    {
        "name": "Follow-up — value add",
        "channel": "email",
        "purpose": "follow_up",
        "body": (
            "{first_name} — came across {relevant_article_or_data} and thought of your point about "
            "{their_pain_from_last_convo}. Worth noting.\n\n"
            "Still curious if {specific_question_about_their_situation}."
        ),
    },
]


def seed_initial_data() -> None:
    """Insert seed data if not already present. Safe to call on every startup."""
    db = SessionLocal()
    try:
        _seed_pipeline_stages(db)
        _seed_templates(db)
        _seed_directions(db)
        _sync_directions(db)
        _ensure_dropped_stage(db)
        logger.info("Database seeding complete.")
    except Exception as exc:
        logger.error("Seeding failed: %s", exc)
        db.rollback()
        raise
    finally:
        db.close()


def _seed_pipeline_stages(db) -> None:
    """Insert the 8 workshop pipeline stages if none exist."""
    if db.query(PipelineStage).count() > 0:
        return
    logger.info("Seeding pipeline stages...")
    for s in PIPELINE_STAGES:
        db.add(PipelineStage(
            id=str(uuid.uuid4()),
            name=s["name"],
            order_index=s["order_index"],
            gate_criteria=s["gate_criteria"],
            is_terminal=s["is_terminal"],
        ))
    db.commit()
    logger.info("Pipeline stages seeded.")


def _seed_directions(db) -> None:
    """Seed the primary direction on first launch."""
    if db.query(Direction).count() > 0:
        return
    logger.info("Seeding initial directions...")
    for d in INITIAL_DIRECTIONS:
        db.add(Direction(id=d["id"], name=d["name"], color=d["color"], created_at=NOW))
    db.commit()
    logger.info("Directions seeded.")


def _sync_directions(db) -> None:
    """Consolidate to a single direction and assign all contacts to it."""
    primary = db.query(Direction).filter(Direction.name == PRIMARY_DIRECTION_NAME).first()
    if not primary:
        # Rename the first existing direction, or create one.
        existing = db.query(Direction).order_by(Direction.created_at).first()
        if existing:
            existing.name = PRIMARY_DIRECTION_NAME
            primary = existing
        else:
            primary = Direction(
                id=PRIMARY_DIRECTION_ID,
                name=PRIMARY_DIRECTION_NAME,
                color="#6366f1",
                created_at=NOW,
            )
            db.add(primary)
            db.flush()

    # Remove legacy D1/D2 directions; reassign their contacts to primary first.
    obsolete_names = ("D1 — Procurement AI", "D2 — Import-Export Compliance")
    for old in db.query(Direction).filter(Direction.name.in_(obsolete_names)).all():
        for contact in list(old.contacts):
            if primary not in contact.directions:
                contact.directions.append(primary)
        db.delete(old)

    # Assign every contact to the primary direction.
    for contact in db.query(Contact).all():
        if primary not in contact.directions:
            contact.directions.append(primary)
        contact.direction = PRIMARY_DIRECTION_NAME

    db.commit()


def _ensure_dropped_stage(db) -> None:
    """Add Dropped stage to existing databases that predate migration 005."""
    if db.query(PipelineStage).filter(PipelineStage.name == "Dropped").first():
        return
    logger.info("Adding Dropped pipeline stage...")
    for stage in db.query(PipelineStage).filter(PipelineStage.name.in_(("Closed-Won", "Closed-Lost"))).all():
        stage.order_index += 1
    negotiation = db.query(PipelineStage).filter(PipelineStage.name == "Negotiation").first()
    dropped_index = (negotiation.order_index + 1) if negotiation else 5
    db.add(PipelineStage(
        id=str(uuid.uuid4()),
        name="Dropped",
        order_index=dropped_index,
        gate_criteria="Not worth pursuing — archived from active pipeline",
        is_terminal=True,
    ))
    db.commit()


def _seed_templates(db) -> None:
    """Insert the 5 workshop-aligned message templates if none exist."""
    if db.query(Template).count() > 0:
        return
    logger.info("Seeding message templates...")
    for t in TEMPLATES:
        db.add(Template(
            id=str(uuid.uuid4()),
            name=t["name"],
            channel=t["channel"],
            purpose=t["purpose"],
            body=t["body"],
            created_at=NOW,
        ))
    db.commit()
    logger.info("Templates seeded.")
