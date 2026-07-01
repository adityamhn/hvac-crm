"""
models/template.py — Template ORM model (outreach message templates).

Role in architecture:
    Reusable message templates with {placeholder} syntax. Used in the outreach
    composer (M3) and AI drafting (M6). Seeded with workshop-aligned cold email
    and LinkedIn templates on first launch.

What calls this:
    - models/__init__.py
    - routers/templates.py
    - seed.py
    - alembic/env.py (via Base.metadata)
"""

import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, Text

from database import Base


def _new_uuid() -> str:
    return str(uuid.uuid4())


class Template(Base):
    """An outreach message template with placeholder substitution syntax.

    Placeholder format: {first_name}, {company}, {trigger_event}, etc.
    Substitution is performed client-side in the message composer.

    Columns:
        id:         UUID primary key.
        name:       Human-readable template name shown in the picker.
        channel:    'email' / 'linkedin' / 'whatsapp'
        purpose:    'cold_outreach' / 'follow_up' / 'warm_intro' / 'meeting_request'
        body:       Template body with {placeholder} syntax.
                    For email: may include Subject: line at the top.
        created_at: Row creation timestamp.
    """

    __tablename__ = "templates"

    id = Column(Text, primary_key=True, default=_new_uuid)
    name = Column(Text, nullable=False)
    channel = Column(Text, nullable=False, default="email")
    purpose = Column(Text, nullable=False, default="cold_outreach")
    body = Column(Text, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
