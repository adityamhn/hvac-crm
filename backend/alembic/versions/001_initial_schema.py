"""Initial schema: pipeline_stages and contacts tables.

Revision ID: 001
Revises:
Create Date: 2026-04-20

This migration creates the two core tables needed for Milestone 1.
All other tables (activities, notes, insights, etc.) are added in Milestone 2.
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create pipeline_stages and contacts tables."""

    # pipeline_stages must be created first because contacts references it
    # (conceptually — stored as TEXT, not a hard FK, but logical ordering matters).
    op.create_table(
        "pipeline_stages",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("gate_criteria", sa.Text(), nullable=True),
        sa.Column("is_terminal", sa.Boolean(), nullable=False, server_default="0"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name"),
    )

    op.create_table(
        "contacts",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("full_name", sa.Text(), nullable=False),
        sa.Column("company", sa.Text(), nullable=True),
        sa.Column("role", sa.Text(), nullable=True),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("linkedin_url", sa.Text(), nullable=True),
        sa.Column("direction", sa.Text(), nullable=True, server_default="Unknown"),
        sa.Column("contact_type", sa.Text(), nullable=False, server_default="Sales"),
        sa.Column("pipeline_stage", sa.Text(), nullable=False, server_default="Prospecting"),
        sa.Column("icp_score", sa.Integer(), nullable=True),
        sa.Column("icp_reasoning", sa.Text(), nullable=True),
        sa.Column("source", sa.Text(), nullable=True),
        sa.Column("tags", sa.Text(), nullable=True, server_default="[]"),
        sa.Column("notes_summary", sa.Text(), nullable=True),
        sa.Column("touch_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_touch_at", sa.DateTime(), nullable=True),
        sa.Column("next_step", sa.Text(), nullable=True),
        sa.Column("next_step_due", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )

    # Index for common query patterns.
    op.create_index("ix_contacts_pipeline_stage", "contacts", ["pipeline_stage"])
    op.create_index("ix_contacts_direction", "contacts", ["direction"])
    op.create_index("ix_contacts_contact_type", "contacts", ["contact_type"])
    op.create_index("ix_contacts_updated_at", "contacts", ["updated_at"])


def downgrade() -> None:
    """Drop contacts and pipeline_stages tables."""
    op.drop_table("contacts")
    op.drop_table("pipeline_stages")
