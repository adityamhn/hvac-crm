"""
schemas/note.py — Pydantic schemas for notes.

What calls this: routers/notes.py
"""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

VALID_KINDS = {"prep", "debrief", "thesis", "misc"}


class NoteCreate(BaseModel):
    contact_id: Optional[str] = None
    body: str = Field(..., min_length=1)
    kind: Optional[str] = "misc"


class NoteUpdate(BaseModel):
    body: Optional[str] = None
    kind: Optional[str] = None


class NoteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    contact_id: Optional[str] = None
    body: str
    kind: Optional[str] = None
    created_at: datetime
