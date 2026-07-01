"""Add core tables: activities, notes, insights, templates.

Revision ID: 002
Revises: 001
Create Date: 2026-04-20

Adds the remaining tables needed for Milestone 2. style_observations and
ingestion_queue are added in later milestones (M7 and M5 respectively).
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "002"
down_revision: Union[str, None] = "001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "activities",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("contact_id", sa.Text(), sa.ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("channel", sa.Text(), nullable=False),
        sa.Column("direction", sa.Text(), nullable=False, server_default="outbound"),
        sa.Column("content", sa.Text(), nullable=True),
        sa.Column("subject", sa.Text(), nullable=True),
        sa.Column("touch_number", sa.Integer(), nullable=True),
        sa.Column("occurred_at", sa.DateTime(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("source_type", sa.Text(), nullable=True, server_default="manual"),
        sa.Column("raw_input", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_occurred_at", "activities", ["occurred_at"])

    op.create_table(
        "notes",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("contact_id", sa.Text(), sa.ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("kind", sa.Text(), nullable=True, server_default="misc"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_notes_contact_id", "notes", ["contact_id"])

    op.create_table(
        "insights",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("contact_id", sa.Text(), sa.ForeignKey("contacts.id", ondelete="CASCADE"), nullable=True),
        sa.Column("activity_id", sa.Text(), sa.ForeignKey("activities.id", ondelete="SET NULL"), nullable=True),
        sa.Column("problem_statement", sa.Text(), nullable=True),
        sa.Column("industry", sa.Text(), nullable=True),
        sa.Column("role_of_speaker", sa.Text(), nullable=True),
        sa.Column("direction_relevance", sa.Text(), nullable=True),
        sa.Column("confidence", sa.Float(), nullable=True),
        sa.Column("extracted_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_insights_contact_id", "insights", ["contact_id"])
    op.create_index("ix_insights_direction_relevance", "insights", ["direction_relevance"])

    op.create_table(
        "templates",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("channel", sa.Text(), nullable=False, server_default="email"),
        sa.Column("purpose", sa.Text(), nullable=False, server_default="cold_outreach"),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    op.drop_table("templates")
    op.drop_table("insights")
    op.drop_table("notes")
    op.drop_table("activities")
