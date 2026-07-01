"""
routers/notes.py — FastAPI router for /api/notes endpoints.

Endpoints:
    GET    /api/contacts/{contact_id}/notes   — List notes for a contact
    POST   /api/notes                          — Create a note
    PATCH  /api/notes/{id}                     — Update a note
    DELETE /api/notes/{id}                     — Delete a note

What calls this: main.py
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timezone

from database import get_db
from models.note import Note
from schemas.note import NoteCreate, NoteResponse, NoteUpdate

router = APIRouter(tags=["notes"])


@router.get("/contacts/{contact_id}/notes", response_model=List[NoteResponse])
def list_notes(contact_id: str, db: Session = Depends(get_db)):
    """Return all notes for a contact, newest first."""
    return (
        db.query(Note)
        .filter(Note.contact_id == contact_id)
        .order_by(Note.created_at.desc())
        .all()
    )


@router.post("/notes", response_model=NoteResponse, status_code=status.HTTP_201_CREATED)
def create_note(payload: NoteCreate, db: Session = Depends(get_db)):
    """Create a new note."""
    note = Note(
        contact_id=payload.contact_id,
        body=payload.body,
        kind=payload.kind or "misc",
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@router.patch("/notes/{note_id}", response_model=NoteResponse)
def update_note(note_id: str, payload: NoteUpdate, db: Session = Depends(get_db)):
    """Update a note body or kind."""
    note = db.query(Note).filter(Note.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(note, field, value)

    db.commit()
    db.refresh(note)
    return note


@router.delete("/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(note_id: str, db: Session = Depends(get_db)):
    """Delete a note."""
    note = db.query(Note).filter(Note.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    db.delete(note)
    db.commit()
