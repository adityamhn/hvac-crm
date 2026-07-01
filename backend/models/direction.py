"""models/direction.py — Direction and contact_directions association table."""

import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Text, Table
from sqlalchemy.orm import relationship

from database import Base


def _new_uuid() -> str:
    return str(uuid.uuid4())


# Many-to-many association table between contacts and directions.
contact_directions = Table(
    "contact_directions",
    Base.metadata,
    Column("contact_id", Text, ForeignKey("contacts.id", ondelete="CASCADE"), primary_key=True),
    Column("direction_id", Text, ForeignKey("directions.id", ondelete="CASCADE"), primary_key=True),
)


class Direction(Base):
    __tablename__ = "directions"

    id = Column(Text, primary_key=True, default=_new_uuid)
    name = Column(Text, unique=True, nullable=False)
    color = Column(Text, nullable=True, default="#6366f1")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    # Back-reference: list of Contact objects assigned to this direction.
    contacts = relationship("Contact", secondary="contact_directions", back_populates="directions")
