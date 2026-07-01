"""schemas/__init__.py — Re-exports all Pydantic schemas."""

from schemas.activity import ActivityCreate, ActivityResponse
from schemas.contact import (
    ContactCreate,
    ContactListResponse,
    ContactResponse,
    ContactUpdate,
    PipelineStageResponse,
)
from schemas.note import NoteCreate, NoteResponse, NoteUpdate
from schemas.template import (
    ImportContactsPayload,
    ImportResult,
    TemplateCreate,
    TemplateResponse,
    TemplateUpdate,
)

__all__ = [
    "ActivityCreate", "ActivityResponse",
    "ContactCreate", "ContactListResponse", "ContactResponse", "ContactUpdate", "PipelineStageResponse",
    "NoteCreate", "NoteResponse", "NoteUpdate",
    "TemplateCreate", "TemplateResponse", "TemplateUpdate",
    "ImportContactsPayload", "ImportResult",
]
