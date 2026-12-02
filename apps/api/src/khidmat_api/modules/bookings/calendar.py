"""A physiotherapist's calendar: sessions, offers waiting for a reply and time off.

The physiotherapist sees it in their panel, and staff see the same view on the physio's record.
"""

from datetime import UTC, date, datetime, timedelta
from itertools import pairwise
from typing import Literal
from uuid import UUID

from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.core.errors import ConflictError, NotFoundError
from khidmat_api.modules.bookings.models import (
    Booking,
    BookingStatus,
    TreatmentSession,
)
from khidmat_api.modules.bookings.schedule import (
    OPEN_SESSION_STATUSES,
    booking_window,
    hold_active,
    local_midnight,
)
from khidmat_api.modules.catalog.models import Area, ServiceType
from khidmat_api.modules.patients.models import Patient
from khidmat_api.modules.providers.models import Provider, ProviderDayHours, ProviderTimeOff
from khidmat_api.modules.providers.service import get_availability, get_day_hours

MAX_CALENDAR_DAYS = 42
MAX_TIME_OFF = timedelta(days=62)


class WeeklyHours(BaseModel):
    day_of_week: int
    start_minute: int
    end_minute: int


class DayHoursView(BaseModel):
    day: date
    start_minute: int
    end_minute: int


class TimeOffView(BaseModel):
    id: UUID
    start_at: datetime
    end_at: datetime
    reason: str | None


class CalendarEvent(BaseModel):
    kind: Literal["SESSION", "OFFER"]
    booking_id: UUID
    booking_number: int
    session_id: UUID | None
    sequence: int | None
    sessions_count: int
    start_at: datetime
    end_at: datetime
    # A session's status, or AWAITING for an offer that still needs a reply.
    status: str
    patient_name: str
    service_name: str
    area_name: str
    visit_type: str
    hold_expires_at: datetime | None


class CalendarView(BaseModel):
    start: date
    days: int
    slot_minutes: int
    weekly_hours: list[WeeklyHours]
    # Dates planned on their own. Their hours replace the weekly hours.
    day_hours: list[DayHoursView]
    time_off: list[TimeOffView]
    events: list[CalendarEvent]


async def _labels(
    session: AsyncSession, bookings: list[Booking]
) -> dict[UUID, tuple[str, str, str]]:
    labels: dict[UUID, tuple[str, str, str]] = {}
    for booking in bookings:
        patient = await session.get(Patient, booking.patient_id)
        service = await session.get(ServiceType, booking.service_type_id)
        area = await session.get(Area, booking.area_id)
        labels[booking.id] = (
            patient.name if patient else "",
            service.name if service else "",
            area.name if area else "",
        )
    return labels


async def provider_calendar(
    session: AsyncSession, provider: Provider, first: date, days: int
) -> CalendarView:
    days = max(1, min(days, MAX_CALENDAR_DAYS))
    start, end = local_midnight(first), local_midnight(first + timedelta(days=days))
    session_rows = list(
        await session.execute(
            select(TreatmentSession, Booking)
            .join(Booking, Booking.id == TreatmentSession.booking_id)
            .where(
                TreatmentSession.provider_id == provider.id,
                TreatmentSession.scheduled_at >= start,
                TreatmentSession.scheduled_at < end,
            )
            .order_by(TreatmentSession.scheduled_at)
        )
    )
    offers = list(
        await session.scalars(
            select(Booking).where(
                Booking.provider_id == provider.id,
                Booking.status == BookingStatus.AWAITING_ACCEPTANCE,
                hold_active(),
                Booking.preferred_start_at >= start,
                Booking.preferred_start_at < end,
            )
        )
    )
    labels = await _labels(session, [booking for _, booking in session_rows] + offers)

    events = [
        CalendarEvent(
            kind="SESSION",
            booking_id=booking.id,
            booking_number=booking.number,
            session_id=row.id,
            sequence=row.sequence,
            sessions_count=booking.sessions_count,
            start_at=row.scheduled_at,
            end_at=row.scheduled_at + timedelta(minutes=row.duration_minutes),
            status=row.status.value,
            patient_name=labels[booking.id][0],
            service_name=labels[booking.id][1],
            area_name=labels[booking.id][2],
            visit_type=booking.visit_type.value,
            hold_expires_at=None,
        )
        for row, booking in session_rows
    ]
    events += [
        CalendarEvent(
            kind="OFFER",
            booking_id=booking.id,
            booking_number=booking.number,
            session_id=None,
            sequence=None,
            sessions_count=booking.sessions_count,
            start_at=booking.preferred_start_at,
            end_at=booking.preferred_start_at + timedelta(minutes=booking.duration_minutes),
            status="AWAITING",
            patient_name=labels[booking.id][0],
            service_name=labels[booking.id][1],
            area_name=labels[booking.id][2],
            visit_type=booking.visit_type.value,
            hold_expires_at=booking.hold_expires_at,
        )
        for booking in offers
    ]
    events.sort(key=lambda event: event.start_at)

    time_off = await session.scalars(
        select(ProviderTimeOff)
        .where(
            ProviderTimeOff.provider_id == provider.id,
            ProviderTimeOff.start_at < end,
            ProviderTimeOff.end_at > start,
        )
        .order_by(ProviderTimeOff.start_at)
    )
    return CalendarView(
        start=first,
        days=days,
        slot_minutes=provider.slot_minutes,
        weekly_hours=[
            WeeklyHours(
                day_of_week=row.day_of_week,
                start_minute=row.start_minute,
                end_minute=row.end_minute,
            )
            for row in await get_availability(session, provider.id)
        ],
        day_hours=[
            DayHoursView(day=day, start_minute=begin, end_minute=finish)
            for day, hours in (
                await get_day_hours(session, provider.id, first, first + timedelta(days=days - 1))
            ).items()
            for begin, finish in hours
        ],
        time_off=[
            TimeOffView(id=row.id, start_at=row.start_at, end_at=row.end_at, reason=row.reason)
            for row in time_off
        ],
        events=events,
    )


async def add_time_off(
    session: AsyncSession,
    provider: Provider,
    start_at: datetime,
    end_at: datetime,
    reason: str | None,
) -> ProviderTimeOff:
    """Block time. Booked sessions and waiting offers must be dealt with first, so a patient is
    never left with a visit nobody will come to."""
    if end_at <= start_at:
        raise ConflictError("The end must be after the start.")
    if end_at <= datetime.now(UTC):
        raise ConflictError("This time has already passed.")
    if end_at - start_at > MAX_TIME_OFF:
        raise ConflictError("Block at most 62 days at a time.")
    await _require_nothing_booked(session, provider, start_at, end_at)
    row = ProviderTimeOff(
        provider_id=provider.id, start_at=start_at, end_at=end_at, reason=reason or None
    )
    session.add(row)
    await session.commit()
    return row


async def _require_nothing_booked(
    session: AsyncSession, provider: Provider, start_at: datetime, end_at: datetime
) -> None:
    booked = (
        await session.execute(
            select(Booking.number, TreatmentSession.scheduled_at, TreatmentSession.duration_minutes)
            .join(Booking, Booking.id == TreatmentSession.booking_id)
            .where(
                TreatmentSession.provider_id == provider.id,
                TreatmentSession.status.in_(OPEN_SESSION_STATUSES),
                TreatmentSession.scheduled_at < end_at,
                TreatmentSession.scheduled_at >= start_at - timedelta(hours=3),
            )
        )
    ).all()
    for number, at, minutes in booked:
        if at + timedelta(minutes=minutes) > start_at:
            raise ConflictError(
                f"You have a session for order KC-{number} in this time. "
                "Cancel it or contact support before blocking this time."
            )
    waiting = await session.scalar(
        select(Booking.number).where(
            Booking.provider_id == provider.id,
            Booking.status == BookingStatus.AWAITING_ACCEPTANCE,
            hold_active(),
            Booking.preferred_start_at < end_at,
            Booking.preferred_start_at >= start_at - timedelta(hours=3),
        )
    )
    if waiting is not None:
        raise ConflictError(
            f"Order KC-{waiting} is waiting for your reply in this time. Reply to it first."
        )


async def delete_time_off(session: AsyncSession, provider: Provider, time_off_id: UUID) -> None:
    result = await session.execute(
        delete(ProviderTimeOff).where(
            ProviderTimeOff.id == time_off_id, ProviderTimeOff.provider_id == provider.id
        )
    )
    if not result.rowcount:  # type: ignore[attr-defined]
        raise NotFoundError("This blocked time was not found.")
    await session.commit()


# Planning chosen dates --------------------------------------------------------------------------

MAX_PLANNED_DAYS = 62


def _check_days(days: list[date]) -> list[date]:
    """Unique dates from today up to the furthest a patient can book, in order."""
    today, last = booking_window()
    chosen = sorted(set(days))
    if not chosen:
        raise ConflictError("Choose at least one date.")
    if len(chosen) > MAX_PLANNED_DAYS:
        raise ConflictError(f"Choose at most {MAX_PLANNED_DAYS} dates at a time.")
    if chosen[0] < today:
        raise ConflictError("Dates that have passed can't be changed.")
    if chosen[-1] > last:
        raise ConflictError("Patients can book only 60 days ahead. Choose earlier dates.")
    return chosen


def _runs(days: list[date]) -> list[tuple[date, date]]:
    """Back-to-back dates joined into (first, last) runs, so a week off is one blocked stretch."""
    runs: list[tuple[date, date]] = []
    for day in days:
        if runs and runs[-1][1] + timedelta(days=1) == day:
            runs[-1] = (runs[-1][0], day)
        else:
            runs.append((day, day))
    return runs


async def _clear_days(session: AsyncSession, provider: Provider, days: list[date]) -> None:
    """Remove the dates' own hours and any time off lying entirely inside them."""
    await session.execute(
        delete(ProviderDayHours).where(
            ProviderDayHours.provider_id == provider.id, ProviderDayHours.day.in_(days)
        )
    )
    for first, last in _runs(days):
        await session.execute(
            delete(ProviderTimeOff).where(
                ProviderTimeOff.provider_id == provider.id,
                ProviderTimeOff.start_at >= local_midnight(first),
                ProviderTimeOff.end_at <= local_midnight(last + timedelta(days=1)),
            )
        )


async def set_day_hours(
    session: AsyncSession, provider: Provider, days: list[date], hours: list[tuple[int, int]]
) -> None:
    """Work these hours on these dates instead of the weekly hours. Visits already booked stay."""
    chosen = _check_days(days)
    ranges = sorted(hours)
    if not ranges:
        raise ConflictError("Add at least one time range, or mark the dates as days off.")
    if any(end <= start for start, end in ranges):
        raise ConflictError("Each end time must be after its start time.")
    if any(second[0] < first[1] for first, second in pairwise(ranges)):
        raise ConflictError("The time ranges overlap.")
    await _clear_days(session, provider, chosen)
    session.add_all(
        ProviderDayHours(provider_id=provider.id, day=day, start_minute=start, end_minute=end)
        for day in chosen
        for start, end in ranges
    )
    await session.commit()


async def set_days_off(
    session: AsyncSession, provider: Provider, days: list[date], reason: str | None
) -> None:
    """Take whole dates off. Nothing changes unless every date is free of visits and offers."""
    chosen = _check_days(days)
    runs = _runs(chosen)
    for first, last in runs:
        await _require_nothing_booked(
            session, provider, local_midnight(first), local_midnight(last + timedelta(days=1))
        )
    await _clear_days(session, provider, chosen)
    session.add_all(
        ProviderTimeOff(
            provider_id=provider.id,
            start_at=local_midnight(first),
            end_at=local_midnight(last + timedelta(days=1)),
            reason=reason or None,
        )
        for first, last in runs
    )
    await session.commit()


async def reset_days(session: AsyncSession, provider: Provider, days: list[date]) -> None:
    """Go back to the weekly hours on these dates."""
    await _clear_days(session, provider, _check_days(days))
    await session.commit()
