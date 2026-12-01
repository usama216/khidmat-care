"""What patients say about the service, shown on the website once the team approves it."""

from datetime import datetime
from enum import StrEnum
from uuid import UUID

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from khidmat_api.core.models import Base, CreatedAtMixin, UUIDPrimaryKeyMixin, enum_type


class TestimonialStatus(StrEnum):
    PENDING = "PENDING"  # Sent from the website, waiting for the team.
    PUBLISHED = "PUBLISHED"
    HIDDEN = "HIDDEN"


class TestimonialSource(StrEnum):
    WEBSITE = "WEBSITE"  # The patient filled in the feedback form.
    WHATSAPP = "WHATSAPP"  # The team typed in what the patient sent.
    PHONE = "PHONE"
    IN_PERSON = "IN_PERSON"


class Testimonial(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "testimonials"
    __table_args__ = (
        CheckConstraint("rating BETWEEN 1 AND 5", name="rating_range"),
        # Nothing reaches the website without the patient's permission.
        CheckConstraint("status != 'PUBLISHED' OR consent", name="published_needs_consent"),
        Index("ix_testimonials_status_created_at", "status", "created_at"),
        Index("ix_testimonials_ip_hash_created_at", "ip_hash", "created_at"),
    )

    # Shown publicly, so usually a first name and initial, e.g. "Ayesha K.".
    name: Mapped[str] = mapped_column(String(80))
    area: Mapped[str | None] = mapped_column(String(80))
    service: Mapped[str | None] = mapped_column(String(80))
    rating: Mapped[int]
    quote: Mapped[str] = mapped_column(Text)
    # Never shown publicly. Lets the team check the feedback came from a real patient.
    phone: Mapped[str | None] = mapped_column(String(16))
    source: Mapped[TestimonialSource] = mapped_column(enum_type(TestimonialSource, "source"))
    status: Mapped[TestimonialStatus] = mapped_column(
        enum_type(TestimonialStatus, "status"), default=TestimonialStatus.PENDING
    )
    consent: Mapped[bool] = mapped_column(default=False)
    # Where the team keeps proof, e.g. "WhatsApp chat 12 Dec". Never shown publicly.
    note: Mapped[str | None] = mapped_column(Text)
    ip_hash: Mapped[str | None] = mapped_column(String(64))
    published_at: Mapped[datetime | None]
    added_by_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
