"""
models/insight.py — Insight ORM model (extracted problem statements from conversations).

Role in architecture:
    The research layer. Every problem statement extracted from a transcript or screenshot
    becomes an insight row. The Analytics Dashboard (M4) and Discovery Insights (M5)
    aggregate these to show patterns across D1/D2 conversations.

    Table is created in M2 but populated starting in M5 (paste-to-ingest).

What calls this:
    - models/__init__.py
    - routers/insights.py (M5)
    - alembic/env.py (via Base.metadata)
"""

import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, Float, ForeignKey, Text

from database import Base


def _new_uuid() -> str:
    return str(uuid.uuid4())


class Insight(Base):
    """An extracted problem statement or industry signal from a conversation.

    Each insight is linked to the contact who mentioned it and the activity
    (transcript/screenshot) it came from.

    Columns:
        id:                  UUID primary key.
        contact_id:          FK to contacts.id.
        activity_id:         FK to activities.id. The source transcript/screenshot.
        problem_statement:   Verbatim or close paraphrase of the pain point.
        industry:            Normalised industry string (e.g. "Manufacturing", "Logistics").
        role_of_speaker:     Job title of who said this (e.g. "Head of Procurement").
        direction_relevance: Which thesis this insight supports.
        confidence:          0–1 Gemini confidence score.
        extracted_at:        When Gemini extracted this.
    """

    __tablename__ = "insights"

    id = Column(Text, primary_key=True, default=_new_uuid)
    contact_id = Column(Text, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=True)
    activity_id = Column(Text, ForeignKey("activities.id", ondelete="SET NULL"), nullable=True)
    problem_statement = Column(Text, nullable=True)
    industry = Column(Text, nullable=True)
    role_of_speaker = Column(Text, nullable=True)
    direction_relevance = Column(Text, nullable=True)
    confidence = Column(Float, nullable=True)
    extracted_at = Column(DateTime, nullable=False, default=datetime.utcnow)
