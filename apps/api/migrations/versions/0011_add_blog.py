"""add blog

Blog posts in English and Urdu, their categories, and blog pictures as a kind of uploaded file.

Revision ID: 0011
Revises: 0010
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0011"
down_revision: str | None = "0010"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_OLD_PURPOSES = "'PROVIDER_PHOTO', 'PROVIDER_DOCUMENT', 'TOPUP_PROOF'"
_NEW_PURPOSES = f"{_OLD_PURPOSES}, 'BLOG_IMAGE'"


def _enum(name: str, *values: str) -> sa.Enum:
    return sa.Enum(*values, name=name, native_enum=False, create_constraint=True, length=32)


def _created_at() -> sa.Column[sa.DateTime]:
    return sa.Column(
        "created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
    )


def upgrade() -> None:
    op.drop_constraint(op.f("ck_file_assets_purpose"), "file_assets", type_="check")
    op.create_check_constraint(
        op.f("ck_file_assets_purpose"), "file_assets", f"purpose IN ({_NEW_PURPOSES})"
    )

    op.create_table(
        "blog_categories",
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("name_en", sa.String(length=80), nullable=False),
        sa.Column("name_ur", sa.String(length=80), nullable=True),
        sa.Column("description_en", sa.Text(), nullable=True),
        sa.Column("description_ur", sa.Text(), nullable=True),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        _created_at(),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_blog_categories")),
        sa.UniqueConstraint("slug", name=op.f("uq_blog_categories_slug")),
    )

    op.create_table(
        "blog_posts",
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("status", _enum("status", "DRAFT", "PUBLISHED", "ARCHIVED"), nullable=False),
        sa.Column("publish_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("category_id", sa.Uuid(), nullable=True),
        sa.Column("tags", sa.JSON(), nullable=False),
        sa.Column("cover_image_id", sa.Uuid(), nullable=True),
        sa.Column("focus_keyword", sa.String(length=80), nullable=True),
        sa.Column("author_name", sa.String(length=80), nullable=False),
        sa.Column("author_title", sa.String(length=120), nullable=True),
        sa.Column("reviewer_name", sa.String(length=80), nullable=True),
        sa.Column("reviewer_title", sa.String(length=120), nullable=True),
        sa.Column("content_updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by_id", sa.Uuid(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        _created_at(),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["category_id"],
            ["blog_categories.id"],
            name=op.f("fk_blog_posts_category_id_blog_categories"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["cover_image_id"],
            ["file_assets.id"],
            name=op.f("fk_blog_posts_cover_image_id_file_assets"),
        ),
        sa.ForeignKeyConstraint(
            ["created_by_id"], ["users.id"], name=op.f("fk_blog_posts_created_by_id_users")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_blog_posts")),
        sa.UniqueConstraint("slug", name=op.f("uq_blog_posts_slug")),
    )
    op.create_index("ix_blog_posts_category_id", "blog_posts", ["category_id"], unique=False)
    op.create_index("ix_blog_posts_cover_image_id", "blog_posts", ["cover_image_id"], unique=False)
    op.create_index("ix_blog_posts_created_by_id", "blog_posts", ["created_by_id"], unique=False)
    op.create_index(
        "ix_blog_posts_status_publish_at", "blog_posts", ["status", "publish_at"], unique=False
    )

    op.create_table(
        "blog_translations",
        sa.Column("post_id", sa.Uuid(), nullable=False),
        sa.Column("locale", _enum("locale", "en", "ur"), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("excerpt", sa.String(length=320), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("meta_title", sa.String(length=160), nullable=True),
        sa.Column("meta_description", sa.String(length=320), nullable=True),
        sa.Column("cover_alt", sa.String(length=200), nullable=True),
        sa.Column("faqs", sa.JSON(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(
            ["post_id"],
            ["blog_posts.id"],
            name=op.f("fk_blog_translations_post_id_blog_posts"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_blog_translations")),
        sa.UniqueConstraint("post_id", "locale", name=op.f("uq_blog_translations_post_id")),
    )


def downgrade() -> None:
    op.drop_table("blog_translations")
    op.drop_index("ix_blog_posts_status_publish_at", table_name="blog_posts")
    op.drop_index("ix_blog_posts_created_by_id", table_name="blog_posts")
    op.drop_index("ix_blog_posts_cover_image_id", table_name="blog_posts")
    op.drop_index("ix_blog_posts_category_id", table_name="blog_posts")
    op.drop_table("blog_posts")
    op.drop_table("blog_categories")
    op.execute("DELETE FROM file_assets WHERE purpose = 'BLOG_IMAGE'")
    op.drop_constraint(op.f("ck_file_assets_purpose"), "file_assets", type_="check")
    op.create_check_constraint(
        op.f("ck_file_assets_purpose"), "file_assets", f"purpose IN ({_OLD_PURPOSES})"
    )
