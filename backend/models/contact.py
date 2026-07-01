"""
models/contact.py — SQLAlchemy ORM models for contacts and pipeline stages.

Role in architecture:
    Defines the two tables needed for Milestone 1. These are the core of the CRM:
    every outreach action ultimately connects to a Contact.

What calls this:
    - models/__init__.py (re-exports)
    - routers/contacts.py (CRUD operations)
    - routers/pipeline.py (read pipeline stages)
    - seed.py (inserts pipeline stage seed data)
    - alembic/env.py (via Base.metadata for migrations)

Schema source of truth: docs/SCHEMA.md
"""

import uuid
from datetime import datetime, date

from sqlalchemy import Boolean, Column, Date, DateTime, Integer, Text, func
from sqlalchemy.orm import relationship

from database import Base


def _new_uuid() -> str:
    """Generate a new UUID4 string. Used as default for all PK columns."""
    return str(uuid.uuid4())


class PipelineStage(Base):
    """One stage in the 7-stage sales/discovery pipeline.

    Seeded with the workshop framework stages on first launch.
    User can add custom stages later (Milestone 8).

    Columns:
        id:            UUID primary key.
        name:          Unique stage name (e.g., "Prospecting"). Used as FK in Contact.
        order_index:   Controls display order in the Kanban board (left→right).
        gate_criteria: Human-readable description of what defines a contact at this stage.
        is_terminal:   True for Closed-Won and Closed-Lost — contacts here don't advance.
    """

    __tablename__ = "pipeline_stages"

    id = Column(Text, primary_key=True, default=_new_uuid)
    name = Column(Text, unique=True, nullable=False)
    order_index = Column(Integer, nullable=False, default=0)
    gate_criteria = Column(Text, nullable=True)
    is_terminal = Column(Boolean, nullable=False, default=False)


class Contact(Base):
    """A person the user is in contact with — either for sales or discovery.

    Central entity of the CRM. Every activity, note, and insight links back here.

    Columns:
        id:              UUID primary key.
        full_name:       Required. Display name.
        company:         Employer / organisation.
        role:            Job title.
        email:           Primary email address.
        phone:           Phone in E.164 format (e.g., +447700900000) for wa.me links.
        linkedin_url:    Full LinkedIn profile URL.
        direction:       Which startup direction this contact relates to.
                         'D1'=Procurement AI, 'D2'=Import-Export Compliance, 'Both', 'Unknown'.
        contact_type:    'Interview' (discovery call), 'Sales' (pipeline), 'Advisor', 'Investor'.
        pipeline_stage:  Name matching pipeline_stages.name. Defaults to 'Prospecting'.
        icp_score:       0–100 Gemini-assigned fit score. Null until scored.
        icp_reasoning:   Gemini's explanation for the score.
        source:          Where the contact came from.
        tags:            JSON array of string tags (e.g., '["procurement", "fortune500"]').
        notes_summary:   AI-generated 2–3 sentence summary of the relationship. Auto-updated.
        touch_count:     Number of outbound activities logged. Updated on activity creation.
        last_touch_at:   Timestamp of the most recent outbound touch.
        next_step:       Free-text description of the next planned action.
        next_step_due:   Date by which next_step should happen. Powers overdue alerts.
        created_at:      Row creation timestamp (UTC).
        updated_at:      Row last-modified timestamp (UTC). Auto-updated on save.
    """

    __tablename__ = "contacts"

    id = Column(Text, primary_key=True, default=_new_uuid)
    full_name = Column(Text, nullable=False)
    company = Column(Text, nullable=True)
    role = Column(Text, nullable=True)
    email = Column(Text, nullable=True)
    phone = Column(Text, nullable=True)
    linkedin_url = Column(Text, nullable=True)

    # Direction: which EF startup thesis this contact is relevant to.
    direction = Column(Text, nullable=True, default="Unknown")

    # Contact classification — drives which workflows apply.
    contact_type = Column(Text, nullable=False, default="Sales")

    # Pipeline stage name — soft FK to pipeline_stages.name.
    # Stored as text (not integer FK) so stage names remain human-readable
    # in raw SQL queries and CSV exports.
    pipeline_stage = Column(Text, nullable=False, default="Prospecting")

    # LinkedIn profile picture URL — populated by the Chrome extension.
    photo_url = Column(Text, nullable=True)

    # Manual value score 1-10 — user's strategic assessment of this contact.
    value_score = Column(Integer, nullable=True)

    # AI scoring fields — populated by Milestone 6.
    icp_score = Column(Integer, nullable=True)
    icp_reasoning = Column(Text, nullable=True)

    # Source / acquisition channel.
    source = Column(Text, nullable=True)

    # Tags stored as JSON array string: '["tag1", "tag2"]'
    tags = Column(Text, nullable=True, default="[]")

    # AI-generated relationship summary — updated after each ingestion.
    notes_summary = Column(Text, nullable=True)

    # Touch tracking — updated by activity creation logic.
    touch_count = Column(Integer, nullable=False, default=0)
    last_touch_at = Column(DateTime, nullable=True)

    # Next action planning.
    next_step = Column(Text, nullable=True)
    next_step_due = Column(Date, nullable=True)

    # Audit timestamps — set on creation, updated_at refreshed on every write.
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Many-to-many: directions assigned to this contact.
    # lazy="selectin" issues one batched query for all contacts in a list (no N+1).
    directions = relationship(
        "Direction", secondary="contact_directions", back_populates="contacts", lazy="selectin"
    )
