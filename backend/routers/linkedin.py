"""routers/linkedin.py — LinkedIn autofill endpoints for the Chrome extension."""

import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models.contact import Contact
from schemas.contact import ContactResponse

router = APIRouter(tags=["linkedin"])


class LinkedInPrefillPayload(BaseModel):
    name: Optional[str] = None
    headline: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    photo_url: Optional[str] = None
    about: Optional[str] = None
    education: Optional[str] = None


class LinkedInParsePayload(BaseModel):
    text: str


@router.post("/linkedin/prefill", response_model=ContactResponse, status_code=201)
def linkedin_prefill(payload: LinkedInPrefillPayload, db: Session = Depends(get_db)):
    """Create a draft contact from LinkedIn profile data (called by Chrome extension)."""
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    # Build notes_summary from about/bio + education if provided.
    notes_parts = []
    if payload.about:
        notes_parts.append(payload.about)
    if payload.education:
        notes_parts.append(f"Education: {payload.education}")
    notes_summary = "\n\n".join(notes_parts) if notes_parts else None

    role = payload.role  # only from Experience section; headline is unreliable

    contact = Contact(
        full_name=payload.name or "LinkedIn Contact",
        role=role,
        company=payload.company,
        linkedin_url=payload.linkedin_url,
        photo_url=payload.photo_url or None,
        notes_summary=notes_summary,
        source="LinkedIn",
        contact_type="Sales",
        pipeline_stage="Prospecting",
        direction="Unknown",
        tags="[]",
        created_at=now,
        updated_at=now,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.post("/linkedin/parse-text")
def linkedin_parse_text(payload: LinkedInParsePayload):
    """Parse raw LinkedIn page text (copy-paste) and return extracted fields."""
    text = payload.text.strip()
    lines = [l.strip() for l in text.splitlines() if l.strip()]

    name = _extract_name(lines)
    headline = _extract_headline(lines, name)
    company = _extract_company(lines)
    location = _extract_location(lines)

    extracted = sum(1 for v in [name, headline, company, location] if v)
    confidence = extracted / 4.0

    return {
        "name": name,
        "role": headline,
        "company": company,
        "location": location,
        "confidence": confidence,
    }


def _extract_name(lines: list[str]) -> Optional[str]:
    """First line that looks like a person's name (2-4 words, title-cased)."""
    name_re = re.compile(r"^[A-Z][a-z]+(?:\s+[A-Z][a-zA-Z'-]+){1,3}$")
    for line in lines[:10]:
        if name_re.match(line) and len(line) < 60:
            return line
    return lines[0] if lines else None


def _extract_headline(lines: list[str], name: Optional[str]) -> Optional[str]:
    """Line immediately after the name that describes role/position."""
    if not name:
        return None
    try:
        idx = lines.index(name)
        if idx + 1 < len(lines):
            candidate = lines[idx + 1]
            if len(candidate) < 120 and not candidate.lower().startswith("http"):
                return candidate
    except ValueError:
        pass
    return None


def _extract_company(lines: list[str]) -> Optional[str]:
    """Look for 'at CompanyName' pattern or experience section."""
    at_re = re.compile(r"\bat\s+(.+)$", re.IGNORECASE)
    for line in lines[:20]:
        m = at_re.search(line)
        if m:
            candidate = m.group(1).strip()
            if len(candidate) < 80:
                return candidate
    return None


def _extract_location(lines: list[str]) -> Optional[str]:
    """Look for a line matching city/country patterns."""
    loc_re = re.compile(r"^[A-Z][a-zA-Z\s]+,\s+[A-Za-z\s]+$")
    for line in lines[:30]:
        if loc_re.match(line) and len(line) < 80:
            return line
    return None
