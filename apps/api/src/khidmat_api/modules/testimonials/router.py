"""Testimonials: the public feedback form and list, and the team's tools to add and approve them."""

from datetime import UTC, datetime, timedelta
from typing import Annotated
from uuid import UUID

import structlog
from fastapi import APIRouter, Query, Request, Response, status
from sqlalchemy import func, select

from khidmat_api.core.config import Settings
from khidmat_api.core.database import SessionDep
from khidmat_api.core.errors import ConflictError, NotFoundError, RateLimitedError
from khidmat_api.core.pagination import Page, PageParamsDep
from khidmat_api.core.requests import client_ip, hash_ip
from khidmat_api.modules.audit.service import record_audit
from khidmat_api.modules.identity.dependencies import MessagesManagerDep, SettingsDep
from khidmat_api.modules.identity.models import User
from khidmat_api.modules.testimonials.models import (
    Testimonial,
    TestimonialSource,
    TestimonialStatus,
)
from khidmat_api.modules.testimonials.schemas import (
    FeedbackAccepted,
    FeedbackCreate,
    PublicTestimonial,
    TestimonialCreate,
    TestimonialResponse,
    TestimonialUpdate,
)

logger = structlog.get_logger("khidmat.testimonials")

public_router = APIRouter(prefix="/testimonials", tags=["testimonials"])
admin_router = APIRouter(prefix="/admin/testimonials", tags=["admin"])

_RATE_LIMIT_WINDOW = timedelta(hours=1)


class ConsentRequiredError(ConflictError):
    code = "consent_required"
    message = "Only publish feedback the patient agreed to share."


@public_router.post("", status_code=status.HTTP_201_CREATED, summary="Send feedback")
async def send_feedback(
    payload: FeedbackCreate, request: Request, session: SessionDep
) -> FeedbackAccepted:
    # Bots get the normal success response, so they don't learn they were detected.
    if payload.website:
        logger.info("feedback_dropped", reason="honeypot")
        return FeedbackAccepted()

    settings: Settings = request.app.state.settings
    ip_hash = hash_ip(client_ip(request, settings), settings)
    recent = await session.scalar(
        select(func.count())
        .select_from(Testimonial)
        .where(
            Testimonial.ip_hash == ip_hash,
            Testimonial.created_at > datetime.now(UTC) - _RATE_LIMIT_WINDOW,
        )
    )
    if recent is not None and recent >= settings.contact_rate_limit_per_hour:
        raise RateLimitedError

    session.add(
        Testimonial(
            name=payload.name,
            phone=payload.phone,
            area=payload.area,
            service=payload.service,
            rating=payload.rating,
            quote=payload.quote,
            consent=payload.consent,
            source=TestimonialSource.WEBSITE,
            status=TestimonialStatus.PENDING,
            ip_hash=ip_hash,
        )
    )
    await session.commit()
    logger.info("feedback_received", rating=payload.rating)  # No personal data in logs.
    return FeedbackAccepted()


@public_router.get("", summary="Published testimonials, newest first")
async def list_published(
    session: SessionDep,
    response: Response,
    limit: Annotated[int, Query(ge=1, le=30)] = 12,
) -> list[PublicTestimonial]:
    rows = await session.scalars(
        select(Testimonial)
        .where(Testimonial.status == TestimonialStatus.PUBLISHED)
        .order_by(Testimonial.published_at.desc(), Testimonial.id.desc())
        .limit(limit)
    )
    # A few minutes old is fine, and the home page then doesn't hit the database every visit.
    response.headers["Cache-Control"] = "public, max-age=300"
    return [PublicTestimonial.model_validate(row) for row in rows]


async def _view(session: SessionDep, row: Testimonial) -> TestimonialResponse:
    author = await session.get(User, row.added_by_id) if row.added_by_id else None
    return TestimonialResponse.model_validate(row).model_copy(
        update={"added_by_name": author.name if author else None}
    )


def _set_status(row: Testimonial, new: TestimonialStatus) -> None:
    if new is TestimonialStatus.PUBLISHED and not row.consent:
        raise ConsentRequiredError
    if new is TestimonialStatus.PUBLISHED and row.status is not TestimonialStatus.PUBLISHED:
        row.published_at = datetime.now(UTC)
    row.status = new


@admin_router.get("", summary="All testimonials, newest first")
async def list_testimonials(
    _: MessagesManagerDep,
    session: SessionDep,
    params: PageParamsDep,
    status: TestimonialStatus | None = None,
) -> Page[TestimonialResponse]:
    filters = [Testimonial.status == status] if status is not None else []
    total = await session.scalar(select(func.count()).select_from(Testimonial).where(*filters))
    rows = await session.scalars(
        select(Testimonial)
        .where(*filters)
        .order_by(Testimonial.created_at.desc(), Testimonial.id.desc())
        .offset(params.offset)
        .limit(params.page_size)
    )
    return Page(
        items=[await _view(session, row) for row in rows],
        total=total or 0,
        page=params.page,
        page_size=params.page_size,
    )


@admin_router.post("", status_code=status.HTTP_201_CREATED, summary="Add feedback a patient sent")
async def add_testimonial(
    payload: TestimonialCreate,
    admin: MessagesManagerDep,
    session: SessionDep,
    request: Request,
    settings: SettingsDep,
) -> TestimonialResponse:
    row = Testimonial(
        name=payload.name,
        phone=payload.phone,
        area=payload.area,
        service=payload.service,
        rating=payload.rating,
        quote=payload.quote,
        source=payload.source,
        consent=payload.consent,
        note=payload.note,
        status=TestimonialStatus.PENDING,
        added_by_id=admin.id,
    )
    if payload.publish:
        _set_status(row, TestimonialStatus.PUBLISHED)
    session.add(row)
    await session.flush()
    record_audit(
        session,
        actor_id=admin.id,
        action="testimonial.added",
        entity_type="testimonial",
        entity_id=str(row.id),
        metadata={"source": row.source.value, "status": row.status.value},
        ip_address=client_ip(request, settings),
    )
    await session.commit()
    return await _view(session, row)


@admin_router.patch("/{testimonial_id}", summary="Edit, publish or hide a testimonial")
async def update_testimonial(
    testimonial_id: UUID,
    payload: TestimonialUpdate,
    admin: MessagesManagerDep,
    session: SessionDep,
    request: Request,
    settings: SettingsDep,
) -> TestimonialResponse:
    row = await session.get(Testimonial, testimonial_id)
    if row is None:
        raise NotFoundError("This testimonial was not found.")

    changes = payload.model_dump(exclude_unset=True)
    new_status = changes.pop("status", None)
    for field in ("name", "rating", "quote", "consent"):
        if changes.get(field) is not None:
            setattr(row, field, changes[field])
    for field in ("area", "service", "note"):
        if field in changes:
            setattr(row, field, changes[field])
    # Taking consent back takes the testimonial off the website.
    if row.status is TestimonialStatus.PUBLISHED and not row.consent:
        row.status = TestimonialStatus.HIDDEN
    if new_status is not None:
        _set_status(row, new_status)

    record_audit(
        session,
        actor_id=admin.id,
        action="testimonial.updated",
        entity_type="testimonial",
        entity_id=str(row.id),
        metadata={"status": row.status.value, "fields": sorted(payload.model_fields_set)},
        ip_address=client_ip(request, settings),
    )
    await session.commit()
    return await _view(session, row)


@admin_router.delete(
    "/{testimonial_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a testimonial"
)
async def delete_testimonial(
    testimonial_id: UUID,
    admin: MessagesManagerDep,
    session: SessionDep,
    request: Request,
    settings: SettingsDep,
) -> None:
    row = await session.get(Testimonial, testimonial_id)
    if row is None:
        raise NotFoundError("This testimonial was not found.")
    record_audit(
        session,
        actor_id=admin.id,
        action="testimonial.deleted",
        entity_type="testimonial",
        entity_id=str(row.id),
        metadata={"source": row.source.value},
        ip_address=client_ip(request, settings),
    )
    await session.delete(row)
    await session.commit()
