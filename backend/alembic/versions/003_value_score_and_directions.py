"""Add value_score to contacts; add directions and contact_directions tables.

Revision ID: 003
Revises: 002
Create Date: 2026-04-27
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "003"
down_revision: Union[str, None] = "002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

D1_ID = "dir-00000000-0001-0000-0000-000000000001"
D2_ID = "dir-00000000-0001-0000-0000-000000000002"


def upgrade() -> None:
    # Feature: value_score on contacts (1-10 manual score)
    op.add_column("contacts", sa.Column("value_score", sa.Integer(), nullable=True))

    # Feature: user-defined directions table
    op.create_table(
        "directions",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("color", sa.Text(), nullable=True, server_default="#6366f1"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name"),
    )

    # Feature: many-to-many junction table
    op.create_table(
        "contact_directions",
        sa.Column("contact_id", sa.Text(),
                  sa.ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("direction_id", sa.Text(),
                  sa.ForeignKey("directions.id", ondelete="CASCADE"), nullable=False),
        sa.PrimaryKeyConstraint("contact_id", "direction_id"),
    )
    op.create_index("ix_contact_directions_contact_id", "contact_directions", ["contact_id"])
    op.create_index("ix_contact_directions_direction_id", "contact_directions", ["direction_id"])

    # Seed the two initial directions with stable IDs so seed.py can reference them.
    now = "2026-04-27 00:00:00"
    op.execute(
        f"INSERT INTO directions (id, name, color, created_at) VALUES "
        f"('{D1_ID}', 'D1 — Procurement AI', '#6366f1', '{now}'), "
        f"('{D2_ID}', 'D2 — Import-Export Compliance', '#10b981', '{now}')"
    )

    # Data migration: assign existing contacts to the new direction system.
    op.execute(
        f"INSERT INTO contact_directions (contact_id, direction_id) "
        f"SELECT id, '{D1_ID}' FROM contacts WHERE direction IN ('D1', 'Both')"
    )
    op.execute(
        f"INSERT INTO contact_directions (contact_id, direction_id) "
        f"SELECT id, '{D2_ID}' FROM contacts WHERE direction IN ('D2', 'Both')"
    )


def downgrade() -> None:
    op.drop_index("ix_contact_directions_direction_id", "contact_directions")
    op.drop_index("ix_contact_directions_contact_id", "contact_directions")
    op.drop_table("contact_directions")
    op.drop_table("directions")
    op.drop_column("contacts", "value_score")
