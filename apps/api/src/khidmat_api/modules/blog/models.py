"""Blog posts in English and Urdu, written and published by the team.

The website is built ahead of time, so a published post appears once the site rebuilds. Both
languages share one address (slug), so search engines can pair the two versions.
"""

from datetime import datetime
from enum import StrEnum
from typing import Any
from uuid import UUID

from sqlalchemy import JSON, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from khidmat_api.core.models import (
    Base,
    CreatedAtMixin,
    TimestampMixin,
    UUIDPrimaryKeyMixin,
    enum_type,
)


class PostStatus(StrEnum):
    DRAFT = "DRAFT"
    # Live from publish_at. A future publish_at means the post is scheduled.
    PUBLISHED = "PUBLISHED"
    # Taken off the website but kept.
    ARCHIVED = "ARCHIVED"


class Locale(StrEnum):
    EN = "en"
    UR = "ur"


class BlogCategory(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "blog_categories"

    slug: Mapped[str] = mapped_column(String(80), unique=True)
    name_en: Mapped[str] = mapped_column(String(80))
    name_ur: Mapped[str | None] = mapped_column(String(80))
    # Introduces the category page, which search engines index like any other page.
    description_en: Mapped[str | None] = mapped_column(Text)
    description_ur: Mapped[str | None] = mapped_column(Text)
    position: Mapped[int] = mapped_column(default=0)


class BlogPost(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "blog_posts"
    __table_args__ = (Index("ix_blog_posts_status_publish_at", "status", "publish_at"),)

    slug: Mapped[str] = mapped_column(String(120), unique=True)
    status: Mapped[PostStatus] = mapped_column(
        enum_type(PostStatus, "status"), default=PostStatus.DRAFT
    )
    publish_at: Mapped[datetime | None]
    category_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("blog_categories.id", ondelete="SET NULL"), index=True
    )
    tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    cover_image_id: Mapped[UUID | None] = mapped_column(ForeignKey("file_assets.id"), index=True)
    # The search the post is written for, e.g. "back pain exercises". Only used by the editor's
    # checklist.
    focus_keyword: Mapped[str | None] = mapped_column(String(80))
    # Shown on the post. Health content ranks and converts better with a named, qualified writer
    # and reviewer.
    author_name: Mapped[str] = mapped_column(String(80))
    author_title: Mapped[str | None] = mapped_column(String(120))
    reviewer_name: Mapped[str | None] = mapped_column(String(80))
    reviewer_title: Mapped[str | None] = mapped_column(String(120))
    # When the content last really changed, shown as "Updated" and given to search engines.
    # Fixing a typo doesn't move it.
    content_updated_at: Mapped[datetime | None]
    created_by_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id"), index=True)

    translations: Mapped[list[BlogTranslation]] = relationship(
        back_populates="post",
        cascade="all, delete-orphan",
        lazy="selectin",
        order_by="BlogTranslation.locale",
    )

    def translation(self, locale: Locale) -> BlogTranslation | None:
        return next((t for t in self.translations if t.locale == locale), None)


class BlogTranslation(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "blog_translations"
    __table_args__ = (UniqueConstraint("post_id", "locale"),)

    post_id: Mapped[UUID] = mapped_column(ForeignKey("blog_posts.id", ondelete="CASCADE"))
    locale: Mapped[Locale] = mapped_column(enum_type(Locale, "locale"))
    title: Mapped[str] = mapped_column(String(160))
    excerpt: Mapped[str] = mapped_column(String(320))
    # Markdown. Raw HTML is shown as text, never run.
    body: Mapped[str] = mapped_column(Text)
    # What search results show. Falls back to the title and excerpt when empty.
    meta_title: Mapped[str | None] = mapped_column(String(160))
    meta_description: Mapped[str | None] = mapped_column(String(320))
    cover_alt: Mapped[str | None] = mapped_column(String(200))
    # [{"question": ..., "answer": ...}], shown at the end and given to search engines.
    faqs: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)

    post: Mapped[BlogPost] = relationship(back_populates="translations")
