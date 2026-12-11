"""Physiotherapists who started signing up but didn't finish, and reminding them on WhatsApp.

Signing up has three steps: create an account, fill in the profile with a photo and documents,
then submit it for review. Anyone stuck before submitting is listed here with what is missing,
so staff can remind them all at once instead of messaging each one by hand.
"""

import asyncio
from datetime import UTC, datetime, timedelta
from enum import StrEnum
from typing import Annotated
from uuid import UUID

import structlog
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select

from khidmat_api.core.database import SessionDep
from khidmat_api.core.errors import ServiceUnavailableError
from khidmat_api.core.requests import client_ip
from khidmat_api.modules.audit.service import record_audit
from khidmat_api.modules.identity.dependencies import (
    ProviderVerifierDep,
    SettingsDep,
    require_trusted_origin,
)
from khidmat_api.modules.identity.models import Role, User
from khidmat_api.modules.identity.service import revoke_all_sessions
from khidmat_api.modules.notifications.models import (
    Notification,
    NotificationChannel,
    NotificationStatus,
    NotificationType,
)
from khidmat_api.modules.notifications.whatsapp import (
    TemplateMessage,
    WhatsAppDep,
    WhatsAppSender,
)
from khidmat_api.modules.providers.models import (
    DocumentType,
    Provider,
    ProviderDocument,
    ProviderStatus,
)

logger = structlog.get_logger("khidmat.signups")

router = APIRouter(
    prefix="/admin/provider-signups", tags=["admin"], dependencies=[Depends(require_trusted_origin)]
)

# Nobody is reminded twice within this time, however often staff press the button.
REMINDER_COOLDOWN = timedelta(hours=24)
MAX_LISTED = 500
# Messages go out a few at a time: fast enough for a few hundred, gentle on WhatsApp's limits.
_PARALLEL_SENDS = 5


class SignupStage(StrEnum):
    NO_PROFILE = "NO_PROFILE"  # Created an account, never filled in the profile.
    DRAFT = "DRAFT"  # Filled some of the profile, never submitted it.


class Missing(StrEnum):
    PROFILE = "PROFILE"
    PHOTO = "PHOTO"
    CNIC_FRONT = "CNIC_FRONT"
    CNIC_BACK = "CNIC_BACK"
    DEGREE = "DEGREE"
    SUBMIT = "SUBMIT"  # Everything is uploaded; only the final "Submit" is left.


_REQUIRED = (
    (DocumentType.CNIC_FRONT, Missing.CNIC_FRONT),
    (DocumentType.CNIC_BACK, Missing.CNIC_BACK),
    (DocumentType.DEGREE, Missing.DEGREE),
)


class UnfinishedSignup(BaseModel):
    user_id: UUID
    provider_id: UUID | None
    name: str | None
    phone: str
    registered_at: datetime
    stage: SignupStage
    missing: list[Missing]
    reminders_sent: int
    last_reminded_at: datetime | None
    # False while reminded within the last day.
    can_remind: bool


class UnfinishedSignups(BaseModel):
    items: list[UnfinishedSignup]
    # True once the WhatsApp template is approved and set, so reminders can go in one click.
    reminders_ready: bool
    cooldown_hours: int


class RemindRequest(BaseModel):
    user_ids: Annotated[list[UUID], Field(min_length=1, max_length=MAX_LISTED)]


class RemindResult(BaseModel):
    sent: int
    # Already reminded today, finished meanwhile, or not a physiotherapist.
    skipped: int
    failed: int


def _reminders_ready(template: str | None, sender: WhatsAppSender) -> bool:
    return bool(template) and sender.enabled


class RemoveRequest(BaseModel):
    user_ids: Annotated[list[UUID], Field(min_length=1, max_length=MAX_LISTED)]
    reason: Annotated[str | None, Field(max_length=300)] = None


class ChangedCount(BaseModel):
    changed: int


async def _unfinished(
    session: SessionDep, user_ids: list[UUID] | None = None, *, removed: bool = False
) -> list[UnfinishedSignup]:
    query = (
        select(User, Provider)
        .outerjoin(Provider, Provider.user_id == User.id)
        .where(
            User.role == Role.PROVIDER,
            User.is_active.is_(not removed),
            or_(Provider.id.is_(None), Provider.status == ProviderStatus.DRAFT),
        )
        .order_by(User.created_at.desc())
        .limit(MAX_LISTED)
    )
    if user_ids is not None:
        query = query.where(User.id.in_(user_ids))
    rows: list[tuple[User, Provider | None]] = [
        (row[0], row[1]) for row in await session.execute(query)
    ]
    if not rows:
        return []

    provider_ids = [provider.id for _, provider in rows if provider is not None]
    documents: dict[UUID, set[DocumentType]] = {}
    if provider_ids:
        for provider_id, doc_type in await session.execute(
            select(ProviderDocument.provider_id, ProviderDocument.type).where(
                ProviderDocument.provider_id.in_(provider_ids)
            )
        ):
            documents.setdefault(provider_id, set()).add(doc_type)

    reminders = {
        user_id: (count, last)
        for user_id, count, last in await session.execute(
            select(Notification.user_id, func.count(), func.max(Notification.created_at))
            .where(
                Notification.type == NotificationType.SIGNUP_REMINDER,
                Notification.status == NotificationStatus.SENT,
                Notification.user_id.in_([user.id for user, _ in rows]),
            )
            .group_by(Notification.user_id)
        )
    }

    now = datetime.now(UTC)
    items: list[UnfinishedSignup] = []
    for user, provider in rows:
        if provider is None:
            stage, missing = SignupStage.NO_PROFILE, [Missing.PROFILE]
        else:
            stage = SignupStage.DRAFT
            uploaded = documents.get(provider.id, set())
            missing = [] if provider.photo_file_id else [Missing.PHOTO]
            missing += [label for doc_type, label in _REQUIRED if doc_type not in uploaded]
            missing = missing or [Missing.SUBMIT]
        count, last = reminders.get(user.id, (0, None))
        items.append(
            UnfinishedSignup(
                user_id=user.id,
                provider_id=provider.id if provider else None,
                name=user.name,
                phone=user.phone,
                registered_at=user.created_at,
                stage=stage,
                missing=missing,
                reminders_sent=count,
                last_reminded_at=last,
                can_remind=last is None or now - last >= REMINDER_COOLDOWN,
            )
        )
    return items


@router.get("", summary="Physiotherapists who haven't finished signing up")
async def list_unfinished(
    _: ProviderVerifierDep,
    session: SessionDep,
    settings: SettingsDep,
    whatsapp: WhatsAppDep,
    removed: bool = False,
) -> UnfinishedSignups:
    return UnfinishedSignups(
        items=await _unfinished(session, removed=removed),
        reminders_ready=_reminders_ready(settings.whatsapp_signup_reminder_template, whatsapp),
        cooldown_hours=int(REMINDER_COOLDOWN.total_seconds() // 3600),
    )


@router.post("/remind", summary="Remind them on WhatsApp to finish signing up")
async def remind(
    payload: RemindRequest,
    actor: ProviderVerifierDep,
    session: SessionDep,
    settings: SettingsDep,
    whatsapp: WhatsAppDep,
    request: Request,
) -> RemindResult:
    template = settings.whatsapp_signup_reminder_template
    if not template or not whatsapp.enabled:
        raise ServiceUnavailableError(
            "Reminders can't be sent yet: the WhatsApp template isn't approved and set."
        )
    wanted = list(dict.fromkeys(payload.user_ids))
    due = [item for item in await _unfinished(session, wanted) if item.can_remind]
    gate = asyncio.Semaphore(_PARALLEL_SENDS)

    async def send(item: UnfinishedSignup) -> tuple[str | None, str | None]:
        async with gate:
            try:
                message_id = await whatsapp.send(
                    TemplateMessage(
                        to=item.phone,
                        template=template,
                        language=settings.whatsapp_template_language,
                        parameters=[item.name or "there"],
                    )
                )
            except Exception as exc:  # One failed number must not stop the rest.
                return None, str(exc)[:500] or type(exc).__name__
            return message_id, None

    results = await asyncio.gather(*(send(item) for item in due))
    now = datetime.now(UTC)
    failed = 0
    for item, (message_id, error) in zip(due, results, strict=True):
        failed += error is not None
        session.add(
            Notification(
                user_id=item.user_id,
                type=NotificationType.SIGNUP_REMINDER,
                channel=NotificationChannel.WHATSAPP,
                status=NotificationStatus.FAILED if error else NotificationStatus.SENT,
                title="Sign-up reminder",
                body="Asked to finish their physiotherapist profile.",
                data={"template": template, "message_id": message_id, "stage": item.stage.value},
                error=error,
                sent_at=None if error else now,
            )
        )
    sent = len(due) - failed
    record_audit(
        session,
        actor_id=actor.id,
        action="provider.signup_reminders_sent",
        entity_type="user",
        entity_id=str(actor.id),
        metadata={"sent": sent, "failed": failed, "skipped": len(wanted) - len(due)},
        ip_address=client_ip(request, settings),
    )
    await session.commit()
    if failed:
        logger.warning("signup_reminders_failed", failed=failed, sent=sent)
    return RemindResult(sent=sent, skipped=len(wanted) - len(due), failed=failed)


async def _set_active(
    session: SessionDep, user_ids: list[UUID], *, active: bool
) -> list[UnfinishedSignup]:
    # Only unfinished sign-ups: an approved or submitted physio is never touched from here.
    items = await _unfinished(session, list(dict.fromkeys(user_ids)), removed=active)
    for item in items:
        user = await session.get(User, item.user_id)
        if user is not None:
            user.is_active = active
            if not active:
                await revoke_all_sessions(session, user.id)
    return items


@router.post("/remove", summary="Remove uninterested sign-ups: no login, no more reminders")
async def remove(
    payload: RemoveRequest,
    actor: ProviderVerifierDep,
    session: SessionDep,
    settings: SettingsDep,
    request: Request,
) -> ChangedCount:
    items = await _set_active(session, payload.user_ids, active=False)
    record_audit(
        session,
        actor_id=actor.id,
        action="provider.signups_removed",
        entity_type="user",
        entity_id=str(actor.id),
        metadata={"user_ids": [str(i.user_id) for i in items], "reason": payload.reason},
        ip_address=client_ip(request, settings),
    )
    await session.commit()
    return ChangedCount(changed=len(items))


@router.post("/restore", summary="Bring back sign-ups removed by mistake")
async def restore(
    payload: RemindRequest,
    actor: ProviderVerifierDep,
    session: SessionDep,
    settings: SettingsDep,
    request: Request,
) -> ChangedCount:
    items = await _set_active(session, payload.user_ids, active=True)
    record_audit(
        session,
        actor_id=actor.id,
        action="provider.signups_restored",
        entity_type="user",
        entity_id=str(actor.id),
        metadata={"user_ids": [str(i.user_id) for i in items]},
        ip_address=client_ip(request, settings),
    )
    await session.commit()
    return ChangedCount(changed=len(items))
