"""Request and response shapes for testimonials."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from khidmat_api.core.phone import normalize_phone
from khidmat_api.modules.testimonials.models import TestimonialSource, TestimonialStatus

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
Label = Annotated[str, StringConstraints(strip_whitespace=True, max_length=80)]
Quote = Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=1000)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]
Rating = Annotated[int, Field(ge=1, le=5)]


def _blank_to_none(value: str | None) -> str | None:
    return value or None


class FeedbackCreate(BaseModel):
    """Sent by a patient from the website's feedback page."""

    model_config = ConfigDict(extra="forbid")

    name: Name
    phone: Annotated[str, Field(max_length=32)]
    area: Label | None = None
    service: Label | None = None
    rating: Rating
    quote: Quote
    consent: bool = False
    # Hidden from people by the form. Anything filled in here came from a bot.
    website: Annotated[str, Field(max_length=200)] = ""

    @field_validator("phone")
    @classmethod
    def _normalize_phone(cls, value: str) -> str:
        return normalize_phone(value)

    _blank = field_validator("area", "service")(_blank_to_none)


class FeedbackAccepted(BaseModel):
    status: str = "received"


class PublicTestimonial(BaseModel):
    """What the website shows. No phone number, note or anything else private."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    area: str | None
    service: str | None
    rating: int
    quote: str
    # Shown with the quote, e.g. "Shared on a call, written down by our team".
    source: TestimonialSource
    published_at: datetime | None


class TestimonialCreate(BaseModel):
    """Typed in by the team, e.g. from a patient's WhatsApp message."""

    model_config = ConfigDict(extra="forbid")

    name: Name
    phone: Annotated[str, Field(max_length=32)] | None = None
    area: Label | None = None
    service: Label | None = None
    rating: Rating
    quote: Quote
    source: TestimonialSource = TestimonialSource.WHATSAPP
    consent: bool
    note: Note | None = None
    publish: bool = True

    @field_validator("phone")
    @classmethod
    def _normalize_phone(cls, value: str | None) -> str | None:
        return normalize_phone(value) if value and value.strip() else None

    _blank = field_validator("area", "service", "note")(_blank_to_none)


class TestimonialUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name | None = None
    area: Label | None = None
    service: Label | None = None
    rating: Rating | None = None
    quote: Quote | None = None
    consent: bool | None = None
    note: Note | None = None
    status: TestimonialStatus | None = None

    _blank = field_validator("area", "service", "note")(_blank_to_none)


class TestimonialResponse(PublicTestimonial):
    phone: str | None
    status: TestimonialStatus
    consent: bool
    note: str | None
    created_at: datetime
    added_by_name: str | None = None
