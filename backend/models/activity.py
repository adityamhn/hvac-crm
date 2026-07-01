"""
models/activity.py — Activity ORM model (every touchpoint with a contact).

Role in architecture:
    Activities are the atomic unit of outreach. Every call, email, LinkedIn message,
    WhatsApp, and meeting is an activity row. The touch_count on Contact is derived
    from counting outbound activities.

What calls this:
    - models/__init__.py (re-exports)
    - routers/activities.py
    - alembic/env.py (via Base.metadata)
"""

import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, Text

from database import Base


def _new_uuid() -> str:
    return str(uuid.uuid4())


class Activity(Base):
    """A single touchpoint between the user and a contact.

    The 10+ Touch Rule (workshop framework) is powered by counting outbound
    activities per contact. Each channel type counts as 1 touch.

    Channels and their touch values (all = 1):
        email, linkedin_message, linkedin_connect, whatsapp, call,
        voicemail, meeting, voice_note, loom, other

    Columns:
        id:           UUID primary key.
        contact_id:   FK to contacts.id. Required.
        channel:      Communication channel used.
        direction:    'outbound' (you sent) or 'inbound' (they replied/initiated).
        content:      Message body, call summary, or meeting notes.
        subject:      Email subject line (email channel only).
        touch_number: Rank of this touch in the outbound sequence for this contact.
                      Computed and stored at creation time.
        occurred_at:  When the touchpoint actually happened (may differ from created_at
                      if logging retroactively).
        created_at:   Row creation timestamp.
        source_type:  How this activity was logged.
        raw_input:    Original pasted text if logged via paste-to-ingest (M5).
    """

    __tablename__ = "activities"

    id = Column(Text, primary_key=True, default=_new_uuid)
    contact_id = Column(Text, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False)
    channel = Column(Text, nullable=False)
    direction = Column(Text, nullable=False, default="outbound")
    content = Column(Text, nullable=True)
    subject = Column(Text, nullable=True)
    touch_number = Column(Integer, nullable=True)
    occurred_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    source_type = Column(Text, nullable=True, default="manual")
    raw_input = Column(Text, nullable=True)
