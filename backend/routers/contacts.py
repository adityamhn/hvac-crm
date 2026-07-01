"""
routers/contacts.py — FastAPI router for the /api/contacts endpoints.

Role in architecture:
    Handles all CRUD operations on the contacts table. This is the most-used
    router — almost every user action eventually reads or writes a contact.

Endpoints:
    GET  /api/contacts          — List contacts (filterable, paginated)
    GET  /api/contacts/{id}     — Get a single contact
    POST /api/contacts          — Create a new contact
    PATCH /api/contacts/{id}    — Update a contact (partial)
    DELETE /api/contacts/{id}   — Delete a contact

What calls this:
    - main.py (includes this router with prefix="/api")

What this calls:
    - database.get_db (session dependency)
    - models.Contact (ORM)
    - schemas.ContactCreate / ContactUpdate / ContactResponse (validation)
"""

import json
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from database import get_db
from models.contact import Contact
from models.direction import contact_directions
from schemas.contact import (
    ContactCreate,
    ContactListResponse,
    ContactResponse,
    ContactUpdate,
)

router = APIRouter(tags=["contacts"])


@router.get("/contacts", response_model=ContactListResponse)
def list_contacts(
    stage: Optional[str] = Query(None, description="Filter by pipeline stage name"),
    direction: Optional[str] = Query(None, description="Filter by old direction field: D1/D2/Both/Unknown"),
    direction_id: Optional[str] = Query(None, description="Filter by direction UUID (new system)"),
    contact_type: Optional[str] = Query(None, description="Filter by type: Interview/Sales/Advisor/Investor"),
    search: Optional[str] = Query(None, description="Fuzzy search on name, company, email"),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> ContactListResponse:
    """List all contacts with optional filters.

    Args:
        stage:        Pipeline stage name to filter by.
        direction:    Direction label to filter by.
        contact_type: Contact type to filter by.
        search:       Substring search across name, company, and email fields.
        limit:        Max number of contacts to return (default 100).
        offset:       Number of contacts to skip for pagination.
        db:           Injected database session.

    Returns:
        ContactListResponse with a list of contacts and the total count.
    """
    query = db.query(Contact)

    if stage:
        query = query.filter(Contact.pipeline_stage == stage)

    if direction:
        query = query.filter(Contact.direction == direction)

    if direction_id:
        query = query.filter(
            Contact.id.in_(
                db.query(contact_directions.c.contact_id).filter(
                    contact_directions.c.direction_id == direction_id
                ).scalar_subquery()
            )
        )

    if contact_type:
        query = query.filter(Contact.contact_type == contact_type)

    if search:
        # SQLite LIKE is case-insensitive for ASCII; sufficient for name/email search.
        term = f"%{search}%"
        query = query.filter(
            or_(
                Contact.full_name.ilike(term),
                Contact.company.ilike(term),
                Contact.email.ilike(term),
            )
        )

    total = query.count()
    contacts = query.order_by(Contact.updated_at.desc()).offset(offset).limit(limit).all()

    return ContactListResponse(contacts=contacts, total=total)


@router.get("/contacts/tags/all")
def list_all_tags(db: Session = Depends(get_db)):
    """Return all distinct tags used across contacts, sorted alphabetically.

    Used for tag autocomplete in the contact form and filter UI.
    Parses each contact's JSON tags field and aggregates unique values.

    Returns:
        {"tags": ["tag1", "tag2", ...]}
    """
    rows = db.query(Contact.tags).filter(Contact.tags.isnot(None)).all()
    tag_set: set = set()
    for (tags_json,) in rows:
        try:
            tags = json.loads(tags_json or "[]")
            if isinstance(tags, list):
                tag_set.update(t for t in tags if isinstance(t, str) and t)
        except (json.JSONDecodeError, TypeError):
            pass
    return {"tags": sorted(tag_set)}


@router.get("/contacts/{contact_id}", response_model=ContactResponse)
def get_contact(contact_id: str, db: Session = Depends(get_db)) -> ContactResponse:
    """Fetch a single contact by ID.

    Args:
        contact_id: UUID of the contact.
        db:         Injected database session.

    Returns:
        The contact record.

    Raises:
        HTTPException 404 if contact not found.
    """
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")
    return contact


@router.post("/contacts", response_model=ContactResponse, status_code=status.HTTP_201_CREATED)
def create_contact(payload: ContactCreate, db: Session = Depends(get_db)) -> ContactResponse:
    """Create a new contact.

    Args:
        payload: ContactCreate schema validated from request body.
        db:      Injected database session.

    Returns:
        The newly created contact record.

    Raises:
        HTTPException 422 if validation fails (handled by FastAPI automatically).
    """
    # Convert tags list to JSON string for storage.
    tags_json = json.dumps(payload.tags or [])

    contact = Contact(
        full_name=payload.full_name,
        company=payload.company,
        role=payload.role,
        email=payload.email,
        phone=payload.phone,
        linkedin_url=payload.linkedin_url,
        direction=payload.direction or "Unknown",
        contact_type=payload.contact_type,
        pipeline_stage=payload.pipeline_stage or "Prospecting",
        source=payload.source,
        tags=tags_json,
        next_step=payload.next_step,
        next_step_due=payload.next_step_due,
        value_score=payload.value_score,
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
        updated_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )

    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.patch("/contacts/{contact_id}", response_model=ContactResponse)
def update_contact(
    contact_id: str,
    payload: ContactUpdate,
    db: Session = Depends(get_db),
) -> ContactResponse:
    """Partially update a contact. Only provided fields are changed.

    Args:
        contact_id: UUID of the contact to update.
        payload:    ContactUpdate schema; unset fields are ignored.
        db:         Injected database session.

    Returns:
        The updated contact record.

    Raises:
        HTTPException 404 if contact not found.
    """
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")

    update_data = payload.model_dump(exclude_unset=True)

    # Convert tags list to JSON string if provided.
    if "tags" in update_data and isinstance(update_data["tags"], list):
        update_data["tags"] = json.dumps(update_data["tags"])

    for field, value in update_data.items():
        setattr(contact, field, value)

    contact.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(contact)
    return contact


@router.delete("/contacts/{contact_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contact(contact_id: str, db: Session = Depends(get_db)) -> None:
    """Delete a contact permanently.

    Args:
        contact_id: UUID of the contact to delete.
        db:         Injected database session.

    Raises:
        HTTPException 404 if contact not found.
    """
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")

    db.delete(contact)
    db.commit()
