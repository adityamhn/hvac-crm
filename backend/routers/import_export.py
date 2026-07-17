"""
routers/import_export.py — CSV import and export endpoints.

Role in architecture:
    Import: receives an array of pre-mapped contact dicts from the frontend
    (frontend parses Apollo CSV with PapaParse and maps columns to CRM fields).

    Export: streams a CSV of all contacts to the browser for download, and
    saves a timestamped copy in ~/CRM/exports/.

Endpoints:
    POST /api/contacts/import   — Bulk import contacts from JSON array
    GET  /api/contacts/export   — Download all contacts as CSV

What calls this: main.py (included before the generic /contacts/{id} route
    to avoid route shadowing — 'import' and 'export' are not UUIDs but FastAPI
    processes routes in registration order).
"""

import csv
import io
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from database import CRM_DATA_DIR, get_db
from models.contact import Contact
from schemas.template import ImportContactsPayload, ImportResult

router = APIRouter(tags=["import_export"])

EXPORTS_DIR = CRM_DATA_DIR / "exports"

# Apollo CSV column → CRM field mapping defaults.
# Users can override the mapping in the import UI.
APOLLO_COLUMN_MAP = {
    "First Name": "first_name",
    "Last Name": "last_name",
    "Title": "role",
    "Company": "company",
    "Email": "email",
    "Work Direct Phone": "phone",
    "Corporate Phone": "phone",
    "LinkedIn URL": "linkedin_url",
    "Person Linkedin Url": "linkedin_url",
    "Account LinkedIn URL": None,  # company LinkedIn, not used
    "Stage": "pipeline_stage",
    "Tags": "tags",
}

CSV_EXPORT_COLUMNS = [
    "id", "full_name", "company", "role", "email", "phone",
    "linkedin_url", "direction", "contact_type", "pipeline_stage",
    "icp_score", "source", "tags", "touch_count",
    "last_touch_at", "next_step", "next_step_due", "created_at",
]


@router.post("/contacts/import", response_model=ImportResult, status_code=status.HTTP_200_OK)
def import_contacts(payload: ImportContactsPayload, db: Session = Depends(get_db)):
    """Bulk-import contacts from a JSON array.

    The frontend parses the CSV file with PapaParse and maps columns to CRM
    field names before sending this request. Each dict in payload.contacts
    must have at minimum 'full_name' and 'contact_type'.

    Args:
        payload: ImportContactsPayload with list of contact dicts.
        db: Injected session.

    Returns:
        ImportResult with counts of created/skipped/errored rows.
    """
    created = 0
    skipped = 0
    errors: List[str] = []
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    # Build an email set for duplicate detection (if skip_duplicates=True).
    existing_emails: set = set()
    if payload.skip_duplicates:
        rows = db.query(Contact.email).filter(Contact.email.isnot(None)).all()
        existing_emails = {r.email.lower() for r in rows if r.email}

    for i, row in enumerate(payload.contacts):
        try:
            full_name = _coerce_str(row.get("full_name") or row.get("name") or "")
            if not full_name:
                errors.append(f"Row {i+1}: missing full_name — skipped")
                skipped += 1
                continue

            email = _coerce_str(row.get("email"))
            if payload.skip_duplicates and email and email.lower() in existing_emails:
                skipped += 1
                continue

            tags_raw = row.get("tags", [])
            if isinstance(tags_raw, str):
                tags_json = tags_raw  # Already JSON string from a prior export.
            elif isinstance(tags_raw, list):
                tags_json = json.dumps(tags_raw)
            else:
                tags_json = "[]"

            contact = Contact(
                full_name=full_name,
                company=_coerce_str(row.get("company")),
                role=_coerce_str(row.get("role")),
                email=email or None,
                phone=_coerce_str(row.get("phone")),
                linkedin_url=_coerce_str(row.get("linkedin_url")),
                direction=_coerce_str(row.get("direction")) or "Unknown",
                contact_type=_coerce_str(row.get("contact_type")) or "Sales",
                pipeline_stage=_coerce_str(row.get("pipeline_stage")) or "Prospecting",
                source=_coerce_str(row.get("source")),
                tags=tags_json,
                created_at=now,
                updated_at=now,
            )
            db.add(contact)
            created += 1

            if email:
                existing_emails.add(email.lower())

        except Exception as exc:
            errors.append(f"Row {i+1}: {exc}")
            skipped += 1

    db.commit()
    return ImportResult(created=created, skipped=skipped, errors=errors)


@router.get("/contacts/export")
def export_contacts(db: Session = Depends(get_db)):
    """Export all contacts as a CSV file.

    Saves a timestamped copy in ~/CRM/exports/ and streams the file to the browser.

    Returns:
        Streaming CSV response with Content-Disposition: attachment header.
    """
    contacts = db.query(Contact).order_by(Contact.updated_at.desc()).all()

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=CSV_EXPORT_COLUMNS, extrasaction="ignore")
    writer.writeheader()

    for c in contacts:
        row: Dict[str, Any] = {col: getattr(c, col, "") for col in CSV_EXPORT_COLUMNS}
        # Convert None to empty string for clean CSV output.
        row = {k: ("" if v is None else v) for k, v in row.items()}
        writer.writerow(row)

    csv_content = output.getvalue()

    # Persist a copy in the exports directory.
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    EXPORTS_DIR.mkdir(parents=True, exist_ok=True)
    export_path = EXPORTS_DIR / f"contacts_{timestamp}.csv"
    export_path.write_text(csv_content, encoding="utf-8")

    return StreamingResponse(
        iter([csv_content]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=contacts_{timestamp}.csv"},
    )


def _coerce_str(value: Any) -> str:
    """Convert any value to a stripped string, returning empty string for None/NaN."""
    if value is None:
        return ""
    s = str(value).strip()
    # pandas NaN / Excel empty cells often appear as 'nan' or 'NaN'.
    return "" if s.lower() in ("nan", "none", "null", "") else s
