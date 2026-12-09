"""Resetting a forgotten password with a one-time code.

Patients and physiotherapists sign in with their phone number, and we can't send email, so the
code reaches them on WhatsApp: either sent automatically (once Meta approves the template), or
issued by support, who send it from the business WhatsApp after checking who is asking. Either
way the person chooses the new password themselves; staff never learn it.

Codes are six digits, so they are kept only as a keyed hash, expire quickly, allow five wrong
tries and work once. A new code replaces any earlier one for the same number.
"""

import asyncio
import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid7

import structlog
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.core.config import Settings
from khidmat_api.core.errors import (
    ConflictError,
    NotFoundError,
    RateLimitedError,
    ServiceUnavailableError,
)
from khidmat_api.core.phone import normalize_phone
from khidmat_api.modules.audit.service import record_audit
from khidmat_api.modules.identity.models import OtpCode, Role, User
from khidmat_api.modules.identity.security import hash_password
from khidmat_api.modules.identity.service import (
    ClientInfo,
    SessionTokens,
    _issue_tokens,
    revoke_all_sessions,
)
from khidmat_api.modules.notifications.whatsapp import (
    TemplateMessage,
    WhatsAppError,
    WhatsAppSender,
)

logger = structlog.get_logger("khidmat.auth")

# Staff accounts are reset by an admin on the Team page, never by a code.
RESETTABLE_ROLES = frozenset({Role.PATIENT, Role.PROVIDER})

CODE_LENGTH = 6
SELF_SERVICE_TTL = timedelta(minutes=10)
# Support send the code by hand, and the person may read it a little later.
STAFF_ISSUED_TTL = timedelta(minutes=60)
MAX_ATTEMPTS = 5
RESEND_COOLDOWN = timedelta(seconds=60)
MAX_CODES_PER_HOUR = 3


class InvalidResetCodeError(ConflictError):
    code = "invalid_reset_code"
    message = "This code is incorrect or has expired. Ask for a new one."


class ResetCodeNotSentError(ServiceUnavailableError):
    message = "We couldn't send the WhatsApp message. Please try again, or message our support."


def self_service_enabled(settings: Settings, sender: WhatsAppSender) -> bool:
    """Codes are sent automatically only once the template is approved and set."""
    return bool(settings.whatsapp_password_reset_template) and sender.enabled


def _hash_code(phone: str, code: str, settings: Settings) -> str:
    # Keyed, so a leaked table can't be reversed by trying all million codes.
    key = settings.jwt_secret.get_secret_value().encode()
    return hmac.new(key, f"reset:{phone}:{code}".encode(), hashlib.sha256).hexdigest()


def _new_code() -> str:
    return f"{secrets.randbelow(10**CODE_LENGTH):0{CODE_LENGTH}d}"


async def _issue_code(
    session: AsyncSession, phone: str, ttl: timedelta, settings: Settings
) -> tuple[str, datetime]:
    now = datetime.now(UTC)
    await session.execute(
        update(OtpCode)
        .where(OtpCode.phone == phone, OtpCode.consumed_at.is_(None))
        .values(consumed_at=now)
    )
    code = _new_code()
    expires_at = now + ttl
    session.add(
        OtpCode(phone=phone, code_hash=_hash_code(phone, code, settings), expires_at=expires_at)
    )
    return code, expires_at


async def _resettable_user(session: AsyncSession, phone: str) -> User | None:
    user = await session.scalar(select(User).where(User.phone == phone))
    if user is None or not user.is_active or user.role not in RESETTABLE_ROLES:
        return None
    return user


async def request_reset_code(
    session: AsyncSession,
    sender: WhatsAppSender,
    settings: Settings,
    raw_phone: str,
    ip_address: str,
) -> None:
    """Send a code on WhatsApp. Says nothing about whether the number has an account."""
    template = settings.whatsapp_password_reset_template
    if not template or not sender.enabled:
        raise ServiceUnavailableError("Codes aren't sent automatically yet. Message our support.")
    try:
        phone = normalize_phone(raw_phone)
    except ValueError as exc:
        raise ConflictError("Enter a valid phone number, e.g. 0300 1234567.") from exc

    user = await _resettable_user(session, phone)
    if user is None:
        logger.info("password_reset_unknown_number")
        return

    now = datetime.now(UTC)
    recent = list(
        await session.scalars(
            select(OtpCode.created_at)
            .where(OtpCode.phone == phone, OtpCode.created_at > now - timedelta(hours=1))
            .order_by(OtpCode.created_at.desc())
        )
    )
    if recent and now - recent[0] < RESEND_COOLDOWN:
        raise RateLimitedError("Please wait a minute before asking for another code.")
    if len(recent) >= MAX_CODES_PER_HOUR:
        raise RateLimitedError("Too many codes were asked for. Please try again in an hour.")

    code, _ = await _issue_code(session, phone, SELF_SERVICE_TTL, settings)
    record_audit(
        session,
        actor_id=user.id,
        action="auth.password_reset_requested",
        entity_type="user",
        entity_id=str(user.id),
        ip_address=ip_address,
    )
    # Saved first, so the code in the message is always one that works.
    await session.commit()
    try:
        await sender.send(
            TemplateMessage(
                to=phone,
                template=template,
                language=settings.whatsapp_template_language,
                parameters=[code],
                copy_code=code,
            )
        )
    except WhatsAppError as exc:
        logger.warning("password_reset_send_failed", error=str(exc))
        raise ResetCodeNotSentError from exc


async def reset_with_code(
    session: AsyncSession,
    settings: Settings,
    raw_phone: str,
    code: str,
    new_password: str,
    client: ClientInfo,
) -> SessionTokens:
    """Set a new password with a valid code, sign out everywhere else and sign in here."""
    try:
        phone = normalize_phone(raw_phone)
    except ValueError as exc:
        raise InvalidResetCodeError from exc

    stored = await session.scalar(
        select(OtpCode)
        .where(OtpCode.phone == phone, OtpCode.consumed_at.is_(None))
        .order_by(OtpCode.created_at.desc())
        .limit(1)
        .with_for_update()
    )
    now = datetime.now(UTC)
    if stored is None or stored.expires_at <= now or stored.attempts >= MAX_ATTEMPTS:
        raise InvalidResetCodeError

    if not hmac.compare_digest(stored.code_hash, _hash_code(phone, code.strip(), settings)):
        stored.attempts += 1
        if stored.attempts >= MAX_ATTEMPTS:
            stored.consumed_at = now
        await session.commit()
        raise InvalidResetCodeError

    stored.consumed_at = now
    user = await _resettable_user(session, phone)
    if user is None:
        await session.commit()
        raise InvalidResetCodeError

    user.password_hash = await asyncio.to_thread(hash_password, new_password)
    user.must_change_password = False
    user.password_changed_at = now
    user.failed_login_count = 0
    user.locked_until = None
    await revoke_all_sessions(session, user.id)
    tokens = await _issue_tokens(session, user, settings, client, family_id=uuid7())
    record_audit(
        session,
        actor_id=user.id,
        action="auth.password_reset",
        entity_type="user",
        entity_id=str(user.id),
        ip_address=client.ip_address,
    )
    await session.commit()
    await session.refresh(user)
    return tokens


async def issue_code_for_support(
    session: AsyncSession,
    user_id: UUID,
    *,
    role: Role,
    reason: str,
    actor: User,
    settings: Settings,
    ip_address: str,
    audit_entity: tuple[str, str] | None = None,
) -> tuple[User, str, datetime]:
    """A code support send by hand. Audited with who issued it and how they checked."""
    user = await session.get(User, user_id)
    if user is None or user.role != role:
        raise NotFoundError("This account was not found.")
    if not user.is_active:
        raise ConflictError("This account is switched off, so its password can't be reset.")

    since = datetime.now(UTC) - timedelta(hours=1)
    issued = await session.scalar(
        select(func.count())
        .select_from(OtpCode)
        .where(OtpCode.phone == user.phone, OtpCode.created_at > since)
    )
    if issued is not None and issued >= MAX_CODES_PER_HOUR * 2:
        raise RateLimitedError("Too many codes for this number in the last hour.")

    code, expires_at = await _issue_code(session, user.phone, STAFF_ISSUED_TTL, settings)
    entity_type, entity_id = audit_entity or ("user", str(user.id))
    record_audit(
        session,
        actor_id=actor.id,
        action="user.password_reset_code_issued",
        entity_type=entity_type,
        entity_id=entity_id,
        metadata={"reason": reason},
        ip_address=ip_address,
    )
    await session.commit()
    return user, code, expires_at
