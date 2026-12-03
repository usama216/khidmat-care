"""WhatsApp messages for an approved profile, a new booking, and a confirmed booking."""

from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.modules.notifications.models import Notification, NotificationStatus
from tests.test_marketplace import (  # noqa: F401
    API,
    World,
    _at,
    _book,
    _register_physio,
    world,
)
from tests.test_open_requests import (  # noqa: F401
    SECOND_PHONE,
    FakeWhatsApp,
    _request,
    second,
    whatsapp,
)


async def test_an_approved_physio_is_told_on_whatsapp(
    app: FastAPI, world: World, whatsapp: FakeWhatsApp, session: AsyncSession
) -> None:
    physio, _ = await _register_physio(
        app,
        world.admin,
        phone="03001000009",
        cnic="35202-7654321-9",
        service_id=world.service_id,
        area_id=world.area_id,
    )
    await physio.aclose()
    [message] = whatsapp.of("physio_approved")
    assert message.to == SECOND_PHONE
    assert message.parameters == ["Dr Sana"]
    record = await session.scalar(select(Notification).where(Notification.user_id.is_not(None)))
    assert record is not None
    assert record.status == NotificationStatus.SENT


async def test_a_direct_booking_asks_the_physio_then_confirms_to_both(
    world: World, whatsapp: FakeWhatsApp
) -> None:
    booking = await _book(world)
    [request] = whatsapp.of("physio_booking_request")
    assert request.to == world.physio_phone
    name, number, treatment, area, when, reply_by = request.parameters
    assert name == "Dr Sana"
    assert number.startswith("KC-")
    assert treatment
    assert area
    assert reply_by
    assert when.endswith("10:00 am")
    assert whatsapp.of("physio_booking_confirmed") == [], "Not confirmed until accepted"

    accepted = await world.physio.post(
        f"{API}/provider/jobs/{booking['id']}/respond", json={"accept": True}
    )
    assert accepted.status_code == 200, accepted.text
    assert whatsapp.to("physio_booking_confirmed") == {world.physio_phone}
    [patient] = whatsapp.of("patient_booking_confirmed")
    assert patient.to == world.patient_phone
    assert patient.parameters[0] == "Dr Sana"
    assert patient.parameters[3] == number
    for message in whatsapp.sent:
        assert "House 12" not in str(message.parameters), "No addresses in WhatsApp"


async def test_a_declined_booking_confirms_nothing(world: World, whatsapp: FakeWhatsApp) -> None:
    booking = await _book(world)
    declined = await world.physio.post(
        f"{API}/provider/jobs/{booking['id']}/respond",
        json={"accept": False, "reason": "Away that day"},
    )
    assert declined.status_code == 200, declined.text
    assert whatsapp.of("physio_booking_confirmed") == []
    assert whatsapp.of("patient_booking_confirmed") == []


async def test_picking_an_open_request_confirms_to_both(
    world: World, second: AsyncClient, whatsapp: FakeWhatsApp
) -> None:
    order = await _request(world)
    picked = await second.post(f"{API}/provider/open-requests/{order['id']}/pick")
    assert picked.status_code == 200, picked.text
    assert whatsapp.to("physio_booking_confirmed") == {SECOND_PHONE}
    assert whatsapp.to("patient_booking_confirmed") == {world.patient_phone}


async def test_admin_assigning_a_physio_asks_them(world: World, whatsapp: FakeWhatsApp) -> None:
    order = await _request(world)
    assigned = await world.admin.post(
        f"{API}/admin/bookings/{order['id']}/assign",
        json={"provider_id": world.provider_id, "start_at": _at().isoformat()},
    )
    assert assigned.status_code == 200, assigned.text
    assert whatsapp.to("physio_booking_request") == {world.physio_phone}


async def test_a_failed_confirmation_never_undoes_the_booking(
    world: World, whatsapp: FakeWhatsApp
) -> None:
    whatsapp.unreachable.add(world.patient_phone)
    booking = await _book(world)
    accepted = await world.physio.post(
        f"{API}/provider/jobs/{booking['id']}/respond", json={"accept": True}
    )
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["status"] == "ACTIVE"
    assert whatsapp.to("physio_booking_confirmed") == {world.physio_phone}
