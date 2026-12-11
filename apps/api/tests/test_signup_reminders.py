"""Listing physiotherapists who didn't finish signing up, and reminding them on WhatsApp."""

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.core.config import Settings
from khidmat_api.core.enums import Gender
from khidmat_api.modules.identity.models import Role, User
from khidmat_api.modules.providers.models import Provider, ProviderStatus
from tests.conftest import build_settings
from tests.test_auth import EMAIL, LOGIN, PASSWORD, make_user
from tests.test_open_requests import FakeWhatsApp, whatsapp  # noqa: F401

SIGNUPS = "/api/v1/admin/provider-signups"
REMIND = f"{SIGNUPS}/remind"
TEMPLATE = "physio_signup_reminder"


@pytest.fixture
def settings(database_url: str) -> Settings:
    return build_settings(database_url, whatsapp_signup_reminder_template=TEMPLATE)


async def _physio(
    session: AsyncSession, phone: str, name: str, status: ProviderStatus | None
) -> User:
    user = User(phone=phone, name=name, role=Role.PROVIDER, password_hash="x")
    session.add(user)
    await session.flush()
    if status is not None:
        session.add(
            Provider(
                user_id=user.id,
                gender=Gender.FEMALE,
                cnic_encrypted="encrypted",
                cnic_hash=f"hash-{phone}",
                qualification="DPT",
                experience_years=3,
                status=status,
            )
        )
    await session.commit()
    return user


@pytest.fixture
async def people(client: AsyncClient, session: AsyncSession) -> dict[str, User]:
    people = {
        "account_only": await _physio(session, "+923001000001", "Dr Amna", None),
        "draft": await _physio(session, "+923001000002", "Dr Bilal", ProviderStatus.DRAFT),
        "submitted": await _physio(session, "+923001000003", "Dr Chand", ProviderStatus.PENDING),
        "approved": await _physio(session, "+923001000004", "Dr Dua", ProviderStatus.APPROVED),
    }
    await make_user(session)
    await client.post(LOGIN, json={"identifier": EMAIL, "password": PASSWORD})
    return people


async def test_lists_only_people_who_have_not_submitted(
    client: AsyncClient, people: dict[str, User]
) -> None:
    body = (await client.get(SIGNUPS)).json()
    by_phone = {item["phone"]: item for item in body["items"]}
    assert set(by_phone) == {"+923001000001", "+923001000002"}
    assert by_phone["+923001000001"]["stage"] == "NO_PROFILE"
    assert by_phone["+923001000001"]["missing"] == ["PROFILE"]
    assert by_phone["+923001000002"]["stage"] == "DRAFT"
    assert by_phone["+923001000002"]["missing"] == ["PHOTO", "CNIC_FRONT", "CNIC_BACK", "DEGREE"]
    assert all(item["can_remind"] for item in body["items"])
    # The test app has no WhatsApp credentials, as before the template is approved.
    assert body["reminders_ready"] is False
    ids = [str(people["account_only"].id)]
    assert (await client.post(REMIND, json={"user_ids": ids})).status_code == 503


async def test_one_click_reminds_everyone_once_a_day(
    client: AsyncClient, people: dict[str, User], whatsapp: FakeWhatsApp
) -> None:
    body = (await client.get(SIGNUPS)).json()
    assert body["reminders_ready"] is True
    everyone = [str(user.id) for user in people.values()]

    first = await client.post(REMIND, json={"user_ids": everyone})
    assert first.json() == {"sent": 2, "skipped": 2, "failed": 0}
    assert {(m.to, m.parameters[0]) for m in whatsapp.of(TEMPLATE)} == {
        ("+923001000001", "Dr Amna"),
        ("+923001000002", "Dr Bilal"),
    }

    again = await client.post(REMIND, json={"user_ids": everyone})
    assert again.json() == {"sent": 0, "skipped": 4, "failed": 0}
    assert len(whatsapp.of(TEMPLATE)) == 2

    items = (await client.get(SIGNUPS)).json()["items"]
    assert all(item["reminders_sent"] == 1 and not item["can_remind"] for item in items)


async def test_a_failed_message_can_be_tried_again(
    client: AsyncClient, people: dict[str, User], whatsapp: FakeWhatsApp
) -> None:
    whatsapp.unreachable.add("+923001000001")
    ids = [str(people["account_only"].id), str(people["draft"].id)]
    result = await client.post(REMIND, json={"user_ids": ids})
    assert result.json() == {"sent": 1, "skipped": 0, "failed": 1}
    items = {item["phone"]: item for item in (await client.get(SIGNUPS)).json()["items"]}
    assert items["+923001000001"]["can_remind"] is True
    assert items["+923001000001"]["reminders_sent"] == 0


async def test_remove_hides_them_and_restore_brings_them_back(
    client: AsyncClient, people: dict[str, User]
) -> None:
    ids = [str(people["draft"].id), str(people["approved"].id)]
    response = await client.post(
        f"{SIGNUPS}/remove", json={"user_ids": ids, "reason": "Not interested"}
    )
    # The approved physio is not an unfinished sign-up, so it is left alone.
    assert response.json() == {"changed": 1}
    listed = {item["phone"] for item in (await client.get(SIGNUPS)).json()["items"]}
    assert listed == {"+923001000001"}
    removed = (await client.get(SIGNUPS, params={"removed": True})).json()["items"]
    assert [item["phone"] for item in removed] == ["+923001000002"]

    response = await client.post(f"{SIGNUPS}/restore", json={"user_ids": ids})
    assert response.json() == {"changed": 1}
    listed = {item["phone"] for item in (await client.get(SIGNUPS)).json()["items"]}
    assert listed == {"+923001000001", "+923001000002"}
