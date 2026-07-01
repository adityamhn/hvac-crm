"""
routers/templates.py — FastAPI router for /api/templates endpoints.

Endpoints:
    GET    /api/templates         — List all templates (optionally filter by channel/purpose)
    POST   /api/templates         — Create a template
    PATCH  /api/templates/{id}    — Update a template
    DELETE /api/templates/{id}    — Delete a template

What calls this: main.py
"""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from database import get_db
from models.template import Template
from schemas.template import TemplateCreate, TemplateResponse, TemplateUpdate

router = APIRouter(tags=["templates"])


@router.get("/templates", response_model=List[TemplateResponse])
def list_templates(
    channel: Optional[str] = Query(None),
    purpose: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """List all templates with optional channel/purpose filters."""
    q = db.query(Template)
    if channel:
        q = q.filter(Template.channel == channel)
    if purpose:
        q = q.filter(Template.purpose == purpose)
    return q.order_by(Template.created_at).all()


@router.post("/templates", response_model=TemplateResponse, status_code=status.HTTP_201_CREATED)
def create_template(payload: TemplateCreate, db: Session = Depends(get_db)):
    """Create a new message template."""
    from datetime import datetime, timezone
    template = Template(
        name=payload.name,
        channel=payload.channel,
        purpose=payload.purpose,
        body=payload.body,
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    return template


@router.patch("/templates/{template_id}", response_model=TemplateResponse)
def update_template(template_id: str, payload: TemplateUpdate, db: Session = Depends(get_db)):
    """Update an existing template."""
    template = db.query(Template).filter(Template.id == template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(template, field, value)
    db.commit()
    db.refresh(template)
    return template


@router.delete("/templates/{template_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_template(template_id: str, db: Session = Depends(get_db)):
    """Delete a template."""
    template = db.query(Template).filter(Template.id == template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    db.delete(template)
    db.commit()
