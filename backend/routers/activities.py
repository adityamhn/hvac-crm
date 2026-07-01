"""
routers/activities.py — FastAPI router for /api/activities endpoints.

Role in architecture:
    Activities are the pulse of the CRM. Every logged touch updates the contact's
    touch_count and last_touch_at, which power the 10+ Touch Rule counter and
    the Freshness chart on the dashboard.

Endpoints:
    GET  /api/contacts/{contact_id}/activities   — List activities for a contact
    POST /api/activities                          — Log a new activity
    DELETE /api/activities/{id}                   — Delete an activity

Touch count logic:
    When an outbound activity is created, contact.touch_count is incremented
    and contact.last_touch_at is updated. This is done atomically in the same
    transaction as the activity insert.

What calls this: main.py
What this calls: database.get_db, models.Activity, models.Contact, schemas.ActivityCreate
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from database import get_db
from models.activity import Activity
from models.contact import Contact
from schemas.activity import ActivityCreate, ActivityResponse

router = APIRouter(tags=["activities"])


@router.get("/contacts/{contact_id}/activities", response_model=List[ActivityResponse])
def list_activities(contact_id: str, db: Session = Depends(get_db)):
    """Return all activities for a contact, newest first.

    Args:
        contact_id: UUID of the contact.
        db: Injected session.

    Raises:
        HTTPException 404 if contact not found.
    """
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")

    return (
        db.query(Activity)
        .filter(Activity.contact_id == contact_id)
        .order_by(Activity.occurred_at.desc())
        .all()
    )


@router.post("/activities", response_model=ActivityResponse, status_code=status.HTTP_201_CREATED)
def create_activity(payload: ActivityCreate, db: Session = Depends(get_db)):
    """Log a new touchpoint activity.

    If the activity is outbound, increments contact.touch_count and
    updates contact.last_touch_at. The touch_number is set to the new count.

    Args:
        payload: ActivityCreate validated body.
        db: Injected session.

    Raises:
        HTTPException 404 if contact not found.
    """
    contact = db.query(Contact).filter(Contact.id == payload.contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    occurred = payload.occurred_at or now

    # Update contact's next follow-up date/step if provided with this activity.
    if payload.next_step_due is not None:
        contact.next_step_due = payload.next_step_due
    if payload.next_step and payload.next_step.strip():
        contact.next_step = payload.next_step.strip()

    # Compute touch_number before inserting so it reflects the new count.
    touch_number = None
    if payload.direction == "outbound":
        contact.touch_count = (contact.touch_count or 0) + 1
        contact.last_touch_at = occurred
        contact.updated_at = now
        touch_number = contact.touch_count

    activity = Activity(
        contact_id=payload.contact_id,
        channel=payload.channel,
        direction=payload.direction,
        content=payload.content,
        subject=payload.subject,
        touch_number=touch_number,
        occurred_at=occurred,
        created_at=now,
        source_type=payload.source_type or "manual",
        raw_input=payload.raw_input,
    )

    db.add(activity)
    db.commit()
    db.refresh(activity)
    return activity


@router.delete("/activities/{activity_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_activity(activity_id: str, db: Session = Depends(get_db)):
    """Delete an activity and update the contact's touch count.

    Recounts outbound activities rather than blindly decrementing, to keep
    touch_count accurate even if activities are deleted out of order.

    Args:
        activity_id: UUID of the activity to delete.
        db: Injected session.

    Raises:
        HTTPException 404 if activity not found.
    """
    activity = db.query(Activity).filter(Activity.id == activity_id).first()
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")

    contact_id = activity.contact_id
    db.delete(activity)
    db.flush()

    # Recount outbound touches to keep touch_count accurate.
    outbound_count = (
        db.query(Activity)
        .filter(Activity.contact_id == contact_id, Activity.direction == "outbound")
        .count()
    )
    latest_outbound = (
        db.query(Activity)
        .filter(Activity.contact_id == contact_id, Activity.direction == "outbound")
        .order_by(Activity.occurred_at.desc())
        .first()
    )

    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if contact:
        contact.touch_count = outbound_count
        contact.last_touch_at = latest_outbound.occurred_at if latest_outbound else None
        contact.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)

    db.commit()
