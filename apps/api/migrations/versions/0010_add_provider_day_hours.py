"""add provider day hours

Physiotherapists can set working hours for chosen dates, which replace their weekly hours on
those dates.

Revision ID: 0010
Revises: 0009
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "provider_day_hours",
        sa.Column("provider_id", sa.Uuid(), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("start_minute", sa.Integer(), nullable=False),
        sa.Column("end_minute", sa.Integer(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint(
            "start_minute >= 0 AND end_minute <= 1440 AND start_minute < end_minute",
            name=op.f("ck_provider_day_hours_minutes_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["provider_id"],
            ["providers.id"],
            name=op.f("fk_provider_day_hours_provider_id_providers"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_provider_day_hours")),
    )
    op.create_index(
        "ix_provider_day_hours_provider_id_day",
        "provider_day_hours",
        ["provider_id", "day"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_provider_day_hours_provider_id_day", table_name="provider_day_hours")
    op.drop_table("provider_day_hours")
