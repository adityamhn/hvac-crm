"""
models/note.py — Note ORM model (long-form notes separate from activities).

Role in architecture:
    Notes capture the user's own thinking: meeting prep, debriefs, thesis notes.
    Unlike activities (which are facts about touchpoints), notes are subjective.
    A note can be standalone (not linked to any contact) for general memos.

What calls this:
    - models/__init__.py
    - routers/notes.py
    - alembic/env.py (via Base.metadata)
"""

import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Text

from database import Base


def _new_uuid() -> str:
    return str(uuid.uuid4())


class Note(Base):
    """A free-form note, optionally linked to a contact.

    Columns:
        id:          UUID primary key.
        contact_id:  Optional FK to contacts.id. Null for standalone notes.
        body:        The note content. Markdown supported on the frontend.
        kind:        Classification:
                         'prep'   — meeting/call prep
                         'debrief' — post-call notes
                         'thesis' — hypothesis about a direction
                         'misc'   — everything else
        created_at:  Row creation timestamp.
    """

    __tablename__ = "notes"

    id = Column(Text, primary_key=True, default=_new_uuid)
    contact_id = Column(Text, ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True)
    body = Column(Text, nullable=False)
    kind = Column(Text, nullable=True, default="misc")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
