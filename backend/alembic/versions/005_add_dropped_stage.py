"""Add Dropped pipeline stage.

Revision ID: 005
Revises: 004
Create Date: 2026-06-30
"""

import uuid
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "005"
down_revision: Union[str, None] = "004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DROPPED_ID = str(uuid.uuid4())


def upgrade() -> None:
    conn = op.get_bind()
    exists = conn.execute(
        sa.text("SELECT 1 FROM pipeline_stages WHERE name = 'Dropped'")
    ).fetchone()
    if exists:
        return

    # Shift terminal stages to make room after Negotiation.
    conn.execute(sa.text("UPDATE pipeline_stages SET order_index = 7 WHERE name = 'Closed-Won'"))
    conn.execute(sa.text("UPDATE pipeline_stages SET order_index = 8 WHERE name = 'Closed-Lost'"))

    conn.execute(
        sa.text(
            "INSERT INTO pipeline_stages (id, name, order_index, gate_criteria, is_terminal) "
            "VALUES (:id, 'Dropped', 6, 'Not worth pursuing — archived from active pipeline', 1)"
        ),
        {"id": DROPPED_ID},
    )


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(sa.text("DELETE FROM pipeline_stages WHERE name = 'Dropped'"))
    conn.execute(sa.text("UPDATE pipeline_stages SET order_index = 6 WHERE name = 'Closed-Won'"))
    conn.execute(sa.text("UPDATE pipeline_stages SET order_index = 7 WHERE name = 'Closed-Lost'"))
