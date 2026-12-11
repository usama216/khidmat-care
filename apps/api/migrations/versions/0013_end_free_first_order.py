"""end the free first order

New physiotherapists used to get their first order with no balance needed and no commission on
its first session. The offer is discontinued: nobody who hasn't used it yet keeps it, and new
accounts don't get it. Orders already taken with it keep their free first session.

Revision ID: 0013
Revises: 0012
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0013"
down_revision: str | None = "0012"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column("providers", "free_order_available", server_default=sa.false())
    op.execute("UPDATE providers SET free_order_available = false WHERE free_order_available")


def downgrade() -> None:
    # Who still had the offer unused isn't kept, so only the default is put back.
    op.alter_column("providers", "free_order_available", server_default=sa.true())
