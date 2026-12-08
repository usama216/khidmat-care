"""add testimonials

What patients say about the service. Patients send it from the website, or the team types in
feedback received on WhatsApp or by phone. Nothing is shown publicly until the team publishes it,
and only with the patient's consent.

Revision ID: 0008
Revises: 0007
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _enum(name: str, *values: str) -> sa.Enum:
    return sa.Enum(*values, name=name, native_enum=False, create_constraint=True, length=32)


def upgrade() -> None:
    op.create_table(
        "testimonials",
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("area", sa.String(length=80), nullable=True),
        sa.Column("service", sa.String(length=80), nullable=True),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("quote", sa.Text(), nullable=False),
        sa.Column("phone", sa.String(length=16), nullable=True),
        sa.Column(
            "source", _enum("source", "WEBSITE", "WHATSAPP", "PHONE", "IN_PERSON"), nullable=False
        ),
        sa.Column("status", _enum("status", "PENDING", "PUBLISHED", "HIDDEN"), nullable=False),
        sa.Column("consent", sa.Boolean(), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("ip_hash", sa.String(length=64), nullable=True),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("added_by_id", sa.Uuid(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("rating BETWEEN 1 AND 5", name=op.f("ck_testimonials_rating_range")),
        sa.CheckConstraint(
            "status != 'PUBLISHED' OR consent", name=op.f("ck_testimonials_published_needs_consent")
        ),
        sa.ForeignKeyConstraint(
            ["added_by_id"], ["users.id"], name=op.f("fk_testimonials_added_by_id_users")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_testimonials")),
    )
    op.create_index("ix_testimonials_added_by_id", "testimonials", ["added_by_id"], unique=False)
    op.create_index(
        "ix_testimonials_ip_hash_created_at",
        "testimonials",
        ["ip_hash", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_testimonials_status_created_at", "testimonials", ["status", "created_at"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_testimonials_status_created_at", table_name="testimonials")
    op.drop_index("ix_testimonials_ip_hash_created_at", table_name="testimonials")
    op.drop_index("ix_testimonials_added_by_id", table_name="testimonials")
    op.drop_table("testimonials")
