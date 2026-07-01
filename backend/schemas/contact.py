"""
schemas/contact.py — Pydantic v2 request/response schemas for contacts and pipeline stages.

Role in architecture:
    Defines the API contract between frontend and backend. Distinct from ORM models
    so that we can control exactly what fields are exposed or required via the API.

What calls this:
    - routers/contacts.py (validates request bodies, serialises responses)
    - routers/pipeline.py (serialises pipeline stage responses)

Pydantic v2 note: use `model_config = ConfigDict(from_attributes=True)` (replaces
v1's `orm_mode = True`) to allow constructing schema instances from SQLAlchemy rows.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from schemas.direction import DirectionResponse


# ---------------------------------------------------------------------------
# Pipeline Stage schemas
# ---------------------------------------------------------------------------


class PipelineStageResponse(BaseModel):
    """Schema for a pipeline stage as returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    order_index: int
    gate_criteria: Optional[str] = None
    is_terminal: bool


# ---------------------------------------------------------------------------
# Contact schemas
# ---------------------------------------------------------------------------

# Valid values for enum-like fields — enforced by Pydantic validators.
VALID_DIRECTIONS = {"D1", "D2", "Both", "Unknown"}
VALID_CONTACT_TYPES = {"Interview", "Sales", "Advisor", "Investor"}
VALID_SOURCES = {"Apollo", "LinkedIn", "Warm-intro", "Event", "Other"}


class ContactCreate(BaseModel):
    """Schema for creating a new contact (POST /api/contacts body).

    Only full_name and contact_type are required. Everything else can be
    filled in later as the relationship develops.
    """

    full_name: str = Field(..., min_length=1, max_length=255, description="Display name")
    company: Optional[str] = None
    role: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    linkedin_url: Optional[str] = None
    direction: Optional[str] = "Unknown"
    contact_type: str = Field(..., description="'Interview' | 'Sales' | 'Advisor' | 'Investor'")
    pipeline_stage: Optional[str] = "Prospecting"
    source: Optional[str] = None
    tags: Optional[List[str]] = Field(default_factory=list)
    next_step: Optional[str] = None
    next_step_due: Optional[date] = None
    value_score: Optional[int] = Field(None, ge=1, le=10)
    photo_url: Optional[str] = None

    @field_validator("direction")
    @classmethod
    def validate_direction(cls, v: Optional[str]) -> Optional[str]:
        """Ensure direction is one of the four valid values."""
        if v is not None and v not in VALID_DIRECTIONS:
            raise ValueError(f"direction must be one of {VALID_DIRECTIONS}")
        return v

    @field_validator("contact_type")
    @classmethod
    def validate_contact_type(cls, v: str) -> str:
        """Ensure contact_type is one of the four valid values."""
        if v not in VALID_CONTACT_TYPES:
            raise ValueError(f"contact_type must be one of {VALID_CONTACT_TYPES}")
        return v

    @field_validator("source")
    @classmethod
    def validate_source(cls, v: Optional[str]) -> Optional[str]:
        """Ensure source is a recognised value if provided."""
        if v is not None and v not in VALID_SOURCES:
            raise ValueError(f"source must be one of {VALID_SOURCES}")
        return v


class ContactUpdate(BaseModel):
    """Schema for updating an existing contact (PATCH /api/contacts/{id}).

    All fields optional — only provided fields are updated (partial update).
    """

    full_name: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    linkedin_url: Optional[str] = None
    direction: Optional[str] = None
    contact_type: Optional[str] = None
    pipeline_stage: Optional[str] = None
    source: Optional[str] = None
    tags: Optional[List[str]] = None
    next_step: Optional[str] = None
    next_step_due: Optional[date] = None
    icp_score: Optional[int] = Field(None, ge=0, le=100)
    icp_reasoning: Optional[str] = None
    notes_summary: Optional[str] = None
    value_score: Optional[int] = Field(None, ge=1, le=10)
    photo_url: Optional[str] = None


class ContactResponse(BaseModel):
    """Schema for a contact as returned by the API.

    Includes all fields including computed/AI fields. The frontend uses
    this for both the table row and the contact detail page.
    """

    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    company: Optional[str] = None
    role: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    linkedin_url: Optional[str] = None
    direction: Optional[str] = None
    contact_type: str
    pipeline_stage: str
    icp_score: Optional[int] = None
    icp_reasoning: Optional[str] = None
    source: Optional[str] = None
    tags: Optional[str] = None  # Raw JSON string; frontend parses it.
    notes_summary: Optional[str] = None
    touch_count: int = 0
    last_touch_at: Optional[datetime] = None
    next_step: Optional[str] = None
    next_step_due: Optional[date] = None
    value_score: Optional[int] = None
    photo_url: Optional[str] = None
    directions: List[DirectionResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ContactListResponse(BaseModel):
    """Paginated list of contacts with total count for table rendering."""

    contacts: List[ContactResponse]
    total: int
