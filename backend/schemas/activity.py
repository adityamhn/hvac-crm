"""
schemas/activity.py — Pydantic schemas for activities.

What calls this: routers/activities.py
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

VALID_CHANNELS = {
    "email", "linkedin_message", "linkedin_connect", "whatsapp",
    "call", "voicemail", "meeting", "voice_note", "loom", "other"
}
VALID_DIRECTIONS = {"outbound", "inbound"}
VALID_SOURCE_TYPES = {"manual", "click_to_whatsapp", "click_to_email", "paste_screenshot", "paste_transcript"}


class ActivityCreate(BaseModel):
    """Payload for logging a new activity."""

    contact_id: str
    channel: str = Field(..., description="Communication channel")
    direction: str = Field("outbound", description="'outbound' or 'inbound'")
    content: Optional[str] = None
    subject: Optional[str] = None
    occurred_at: Optional[datetime] = None
    source_type: Optional[str] = "manual"
    raw_input: Optional[str] = None
    # When provided, also updates the contact's next follow-up date/step.
    next_step_due: Optional[date] = None
    next_step: Optional[str] = None


class ActivityResponse(BaseModel):
    """Activity record as returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    contact_id: str
    channel: str
    direction: str
    content: Optional[str] = None
    subject: Optional[str] = None
    touch_number: Optional[int] = None
    occurred_at: datetime
    created_at: datetime
    source_type: Optional[str] = None
    raw_input: Optional[str] = None
