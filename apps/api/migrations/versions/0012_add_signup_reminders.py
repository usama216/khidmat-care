"""add signup reminders

Staff can remind physiotherapists who started signing up but didn't finish. Each reminder is a
notification, so the list shows when someone was last reminded and nobody is messaged twice in
a day.

Revision ID: 0012
Revises: 0011
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0012"
down_revision: str | None = "0011"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_TYPES = (
    "BOOKING_RECEIVED",
    "ASSIGNMENT_OFFERED",
    "PROVIDER_ASSIGNED",
    "PROVIDER_ON_THE_WAY",
    "SESSION_COMPLETED",
    "FEEDBACK_REQUEST",
    "PROVIDER_STATUS_CHANGED",
    "OPEN_REQUEST",
)


def _type_check(values: Sequence[str]) -> str:
    return "type IN (" + ", ".join(f"'{value}'" for value in values) + ")"


def upgrade() -> None:
    op.drop_constraint(op.f("ck_notifications_type"), "notifications", type_="check")
    op.create_check_constraint(
        op.f("ck_notifications_type"), "notifications", _type_check((*_TYPES, "SIGNUP_REMINDER"))
    )


def downgrade() -> None:
    op.execute("DELETE FROM notifications WHERE type = 'SIGNUP_REMINDER'")
    op.drop_constraint(op.f("ck_notifications_type"), "notifications", type_="check")
    op.create_check_constraint(op.f("ck_notifications_type"), "notifications", _type_check(_TYPES))
