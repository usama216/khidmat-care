"""WhatsApp messages about one order: a new booking for a physio, and a confirmed booking.

Like every template here, the parameters hold no patient names, addresses or phone numbers:
those stay in the app, behind sign-in.
"""

from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.core.config import Settings
from khidmat_api.modules.bookings.models import Booking, BookingStatus
from khidmat_api.modules.catalog.models import Area, ServiceType
from khidmat_api.modules.identity.models import User
from khidmat_api.modules.notifications.models import NotificationType
from khidmat_api.modules.notifications.send import Message, send_whatsapp
from khidmat_api.modules.notifications.whatsapp import WhatsAppSender
from khidmat_api.modules.providers.models import Provider
from khidmat_api.modules.providers.service import LOCAL_TIMEZONE


def time_label(moment: datetime) -> str:
    """e.g. "Mon 8 Dec, 4:30 pm", in Lahore time."""
    local = moment.astimezone(LOCAL_TIMEZONE)
    hour = local.hour % 12 or 12
    suffix = "am" if local.hour < 12 else "pm"
    return f"{local:%a} {local.day} {local:%b}, {hour}:{local:%M} {suffix}"


async def _details(session: AsyncSession, booking: Booking) -> tuple[str, str, str, str]:
    """Order number, treatment, area and visit time."""
    service = await session.get(ServiceType, booking.service_type_id)
    area = await session.get(Area, booking.area_id)
    return (
        f"KC-{booking.number}",
        service.name if service else "Physiotherapy",
        area.name if area else "Lahore",
        time_label(booking.preferred_start_at),
    )


async def _physio(session: AsyncSession, booking: Booking) -> User | None:
    provider = await session.get(Provider, booking.provider_id) if booking.provider_id else None
    return await session.get(User, provider.user_id) if provider else None


async def message_booking_request(
    session: AsyncSession, booking: Booking, sender: WhatsAppSender, settings: Settings
) -> None:
    """Tell a physio a patient booked them, so they reply before the hold runs out."""
    if booking.status != BookingStatus.AWAITING_ACCEPTANCE:
        return
    physio = await _physio(session, booking)
    if physio is None:
        return
    number, treatment, area, when = await _details(session, booking)
    reply_by = time_label(booking.hold_expires_at) if booking.hold_expires_at else "the visit"
    await send_whatsapp(
        session,
        sender,
        settings,
        physio,
        Message(
            type=NotificationType.ASSIGNMENT_OFFERED,
            template=settings.whatsapp_booking_request_template,
            parameters=[physio.name or "Doctor", number, treatment, area, when, reply_by],
            title="New booking waiting for your reply",
            body=f"{number}: {treatment} in {area}, {when}. Reply by {reply_by}.",
            booking_id=booking.id,
        ),
    )


async def message_booking_confirmed(
    session: AsyncSession, booking: Booking, sender: WhatsAppSender, settings: Settings
) -> None:
    """Tell the physio and the patient who booked that the visit is confirmed."""
    if booking.status != BookingStatus.ACTIVE:
        return
    physio = await _physio(session, booking)
    if physio is None:
        return
    number, treatment, area, when = await _details(session, booking)
    await send_whatsapp(
        session,
        sender,
        settings,
        physio,
        Message(
            type=NotificationType.PROVIDER_ASSIGNED,
            template=settings.whatsapp_booking_confirmed_physio_template,
            parameters=[physio.name or "Doctor", number, treatment, area, when],
            title="Booking confirmed",
            body=f"{number}: {treatment} in {area}, {when}.",
            booking_id=booking.id,
        ),
    )
    patient = await session.get(User, booking.booked_by_id)
    if patient is None:
        return
    await send_whatsapp(
        session,
        sender,
        settings,
        patient,
        Message(
            type=NotificationType.PROVIDER_ASSIGNED,
            template=settings.whatsapp_booking_confirmed_patient_template,
            parameters=[physio.name or "Your physiotherapist", treatment, when, number],
            title="Your booking is confirmed",
            body=f"{number}: {treatment}, {when}.",
            booking_id=booking.id,
        ),
    )
