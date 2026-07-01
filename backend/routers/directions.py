"""routers/directions.py — CRUD for user-defined directions + contact assignment."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from typing import List

from database import get_db
from models.contact import Contact
from models.direction import Direction
from schemas.direction import DirectionCreate, DirectionResponse

router = APIRouter(tags=["directions"])


@router.get("/directions", response_model=List[DirectionResponse])
def list_directions(db: Session = Depends(get_db)):
    return db.query(Direction).order_by(Direction.name).all()


@router.post("/directions", response_model=DirectionResponse, status_code=status.HTTP_201_CREATED)
def create_direction(payload: DirectionCreate, db: Session = Depends(get_db)):
    direction = Direction(
        name=payload.name.strip(),
        color=payload.color or "#6366f1",
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    db.add(direction)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=f"Direction '{payload.name}' already exists.")
    db.refresh(direction)
    return direction


@router.delete("/directions/{direction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_direction(direction_id: str, db: Session = Depends(get_db)):
    direction = db.query(Direction).filter(Direction.id == direction_id).first()
    if not direction:
        raise HTTPException(status_code=404, detail="Direction not found.")
    db.delete(direction)
    db.commit()


@router.post("/contacts/{contact_id}/directions/{direction_id}", status_code=status.HTTP_204_NO_CONTENT)
def assign_direction(contact_id: str, direction_id: str, db: Session = Depends(get_db)):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found.")
    direction = db.query(Direction).filter(Direction.id == direction_id).first()
    if not direction:
        raise HTTPException(status_code=404, detail="Direction not found.")
    if direction not in contact.directions:
        contact.directions.append(direction)
        db.commit()


@router.delete("/contacts/{contact_id}/directions/{direction_id}", status_code=status.HTTP_204_NO_CONTENT)
def unassign_direction(contact_id: str, direction_id: str, db: Session = Depends(get_db)):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found.")
    direction = db.query(Direction).filter(Direction.id == direction_id).first()
    if not direction:
        raise HTTPException(status_code=404, detail="Direction not found.")
    if direction in contact.directions:
        contact.directions.remove(direction)
        db.commit()
