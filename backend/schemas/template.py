"""
schemas/template.py — Pydantic schemas for message templates.

What calls this: routers/templates.py
"""

from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class TemplateCreate(BaseModel):
    name: str = Field(..., min_length=1)
    channel: str = Field("email", description="'email' | 'linkedin' | 'whatsapp'")
    purpose: str = Field("cold_outreach", description="'cold_outreach' | 'follow_up' | 'warm_intro' | 'meeting_request'")
    body: str = Field(..., min_length=1)


class TemplateUpdate(BaseModel):
    name: Optional[str] = None
    channel: Optional[str] = None
    purpose: Optional[str] = None
    body: Optional[str] = None


class TemplateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    channel: str
    purpose: str
    body: str
    created_at: datetime


class ImportContactsPayload(BaseModel):
    """Payload for bulk contact import (CSV → JSON on frontend, sent here)."""

    contacts: List[dict]
    skip_duplicates: bool = True


class ImportResult(BaseModel):
    created: int
    skipped: int
    errors: List[str]
