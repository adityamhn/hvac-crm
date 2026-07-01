"""Merge Contacted stage into Prospecting.

Revision ID: 006
Revises: 005
Create Date: 2026-06-30
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "006"
down_revision: Union[str, None] = "005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

MERGED_GATE = (
    "Valid contact info + first touch sent (email, LinkedIn, or call)"
)


def upgrade() -> None:
    conn = op.get_bind()

    conn.execute(
        sa.text("UPDATE contacts SET pipeline_stage = 'Prospecting' WHERE pipeline_stage = 'Contacted'")
    )

    contacted = conn.execute(
        sa.text("SELECT 1 FROM pipeline_stages WHERE name = 'Contacted'")
    ).fetchone()
    if not contacted:
        return

    conn.execute(
        sa.text("UPDATE pipeline_stages SET gate_criteria = :gate WHERE name = 'Prospecting'"),
        {"gate": MERGED_GATE},
    )

    conn.execute(sa.text("DELETE FROM pipeline_stages WHERE name = 'Contacted'"))

    # Renumber stages after the removed Contacted column.
    for name, idx in (
        ("Qualified", 1),
        ("Meeting", 2),
        ("Proposal", 3),
        ("Negotiation", 4),
        ("Dropped", 5),
        ("Closed-Won", 6),
        ("Closed-Lost", 7),
    ):
        conn.execute(
            sa.text("UPDATE pipeline_stages SET order_index = :idx WHERE name = :name"),
            {"idx": idx, "name": name},
        )


def downgrade() -> None:
    conn = op.get_bind()

    exists = conn.execute(
        sa.text("SELECT 1 FROM pipeline_stages WHERE name = 'Contacted'")
    ).fetchone()
    if exists:
        return

    for name, idx in (
        ("Closed-Lost", 8),
        ("Closed-Won", 7),
        ("Dropped", 6),
        ("Negotiation", 5),
        ("Proposal", 4),
        ("Meeting", 3),
        ("Qualified", 2),
    ):
        conn.execute(
            sa.text("UPDATE pipeline_stages SET order_index = :idx WHERE name = :name"),
            {"idx": idx, "name": name},
        )

    import uuid
    conn.execute(
        sa.text(
            "INSERT INTO pipeline_stages (id, name, order_index, gate_criteria, is_terminal) "
            "VALUES (:id, 'Contacted', 1, '1st touch sent via Email / LinkedIn / Call', 0)"
        ),
        {"id": str(uuid.uuid4())},
    )
    conn.execute(
        sa.text(
            "UPDATE pipeline_stages SET gate_criteria = 'Valid contact info + ICP fit confirmed' "
            "WHERE name = 'Prospecting'"
        ),
    )
