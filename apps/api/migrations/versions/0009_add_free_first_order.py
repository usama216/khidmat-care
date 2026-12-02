"""add free first order

A new physiotherapist can take their first order without a balance, and its first session has
no commission. Physiotherapists who already took an order have used it.

Revision ID: 0009
Revises: 0008
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0009"
down_revision: str | None = "0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "providers",
        sa.Column(
            "free_order_available", sa.Boolean(), server_default=sa.text("true"), nullable=False
        ),
    )
    op.add_column("providers", sa.Column("free_order_booking_id", sa.Uuid(), nullable=True))
    op.execute(
        """
        UPDATE providers SET free_order_available = false
        WHERE EXISTS (
            SELECT 1 FROM bookings
            WHERE bookings.provider_id = providers.id
              AND bookings.status IN ('ACTIVE', 'COMPLETED')
        )
        """
    )


def downgrade() -> None:
    op.drop_column("providers", "free_order_booking_id")
    op.drop_column("providers", "free_order_available")
