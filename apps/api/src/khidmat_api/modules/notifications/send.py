"""Sending one WhatsApp template message to one account, with a record of how it went."""

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.core.config import Settings
from khidmat_api.modules.identity.models import User
from khidmat_api.modules.notifications.models import (
    Notification,
    NotificationChannel,
    NotificationStatus,
    NotificationType,
)
from khidmat_api.modules.notifications.whatsapp import TemplateMessage, WhatsAppSender

logger = structlog.get_logger("khidmat.whatsapp")


@dataclass(frozen=True)
class Message:
    type: NotificationType
    template: str
    parameters: list[str]
    # What the team sees in the delivery record. Never put patient names or addresses here.
    title: str
    body: str
    booking_id: UUID | None = None
    data: dict[str, Any] | None = None


async def send_whatsapp(
    session: AsyncSession,
    sender: WhatsAppSender,
    settings: Settings,
    user: User,
    message: Message,
) -> bool:
    """Send and record one message. Never raises: whatever was saved before stays saved.

    Commits its own record, so call it after the change it reports on is committed.
    """
    if not sender.enabled:
        logger.info("whatsapp_skipped", template=message.template)
        return False
    error: str | None = None
    message_id: str | None = None
    try:
        message_id = await sender.send(
            TemplateMessage(
                to=user.phone,
                template=message.template,
                language=settings.whatsapp_template_language,
                parameters=message.parameters,
            )
        )
    except Exception as exc:  # A message must never undo or block what it reports on.
        error = str(exc)[:500] or type(exc).__name__
        logger.warning("whatsapp_send_failed", template=message.template, error=error)
    try:
        session.add(
            Notification(
                user_id=user.id,
                booking_id=message.booking_id,
                type=message.type,
                channel=NotificationChannel.WHATSAPP,
                status=NotificationStatus.FAILED if error else NotificationStatus.SENT,
                title=message.title,
                body=message.body,
                data={
                    **(message.data or {}),
                    "template": message.template,
                    "message_id": message_id,
                },
                error=error,
                sent_at=None if error else datetime.now(UTC),
            )
        )
        await session.commit()
    except Exception:
        logger.exception("whatsapp_record_failed", template=message.template)
        await session.rollback()
    return error is None
