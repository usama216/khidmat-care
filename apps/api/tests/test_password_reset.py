"""Resetting a forgotten password with a code sent on WhatsApp, or issued by support."""

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.core.config import Settings
from khidmat_api.modules.audit.models import AuditLog
from khidmat_api.modules.identity.models import Role
from tests.conftest import build_settings
from tests.test_auth import EMAIL, LOGIN, LOGOUT, ME, PASSWORD, make_user
from tests.test_open_requests import FakeWhatsApp, whatsapp  # noqa: F401

REGISTER = "/api/v1/auth/register"
OPTIONS = "/api/v1/auth/password-reset"
SEND_CODE = "/api/v1/auth/password-reset/code"
RESET = "/api/v1/auth/password-reset"
TEMPLATE = "khidmat_password_reset"
PHONE = "+923001112222"
PATIENT = {
    "name": "Ali Raza",
    "phone": "0300-1112222",
    "password": "old-password-1",
    "role": "PATIENT",
}
NEW_PASSWORD = "new-password-2"


@pytest.fixture
def settings(database_url: str) -> Settings:
    return build_settings(database_url, whatsapp_password_reset_template=TEMPLATE)


async def _patient(client: AsyncClient) -> str:
    response = await client.post(REGISTER, json=PATIENT)
    assert response.status_code == 201
    await client.post(LOGOUT)
    return str(response.json()["id"])


def _code(fake: FakeWhatsApp) -> str:
    message = fake.of(TEMPLATE)[-1]
    [code] = message.parameters
    assert message.copy_code == code
    return code


async def test_self_service_is_hidden_until_whatsapp_and_template_are_set(
    client: AsyncClient,
) -> None:
    # The test app has no WhatsApp credentials, as before the template is approved.
    assert (await client.get(OPTIONS)).json() == {"self_service": False}
    assert (await client.post(SEND_CODE, json={"phone": PHONE})).status_code == 503


async def test_a_code_on_whatsapp_resets_the_password_and_signs_in(
    client: AsyncClient, whatsapp: FakeWhatsApp
) -> None:
    await _patient(client)
    assert (await client.get(OPTIONS)).json() == {"self_service": True}

    assert (await client.post(SEND_CODE, json={"phone": "0300 1112222"})).status_code == 202
    [message] = whatsapp.of(TEMPLATE)
    assert message.to == PHONE
    code = _code(whatsapp)

    reset = await client.post(
        RESET, json={"phone": PHONE, "code": code, "new_password": NEW_PASSWORD}
    )
    assert reset.status_code == 200
    assert (await client.get(ME)).status_code == 200

    old = {"identifier": PHONE, "password": PATIENT["password"]}
    assert (await client.post(LOGIN, json=old)).status_code == 401
    new = {"identifier": PHONE, "password": NEW_PASSWORD}
    assert (await client.post(LOGIN, json=new)).status_code == 200

    again = await client.post(RESET, json={"phone": PHONE, "code": code, "new_password": "x" * 9})
    assert again.status_code == 409, "A code works once"


async def test_unknown_numbers_get_the_same_answer_and_no_message(
    client: AsyncClient, whatsapp: FakeWhatsApp
) -> None:
    response = await client.post(SEND_CODE, json={"phone": "03009998888"})
    assert response.status_code == 202
    assert response.json() == {"status": "sent"}
    assert whatsapp.sent == []


async def test_staff_accounts_cannot_use_codes(
    client: AsyncClient, session: AsyncSession, whatsapp: FakeWhatsApp
) -> None:
    await make_user(session, phone="+923001110000", role=Role.ADMIN)
    assert (await client.post(SEND_CODE, json={"phone": "+923001110000"})).status_code == 202
    assert whatsapp.sent == []


async def test_codes_are_limited_and_wrong_guesses_use_up_the_code(
    client: AsyncClient, whatsapp: FakeWhatsApp
) -> None:
    await _patient(client)
    assert (await client.post(SEND_CODE, json={"phone": PHONE})).status_code == 202
    assert (await client.post(SEND_CODE, json={"phone": PHONE})).status_code == 429
    code = _code(whatsapp)
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        attempt = {"phone": PHONE, "code": wrong, "new_password": NEW_PASSWORD}
        assert (await client.post(RESET, json=attempt)).status_code == 409
    right = {"phone": PHONE, "code": code, "new_password": NEW_PASSWORD}
    assert (await client.post(RESET, json=right)).status_code == 409


async def test_support_can_issue_a_code_without_whatsapp_automation(
    client: AsyncClient, session: AsyncSession
) -> None:
    patient_id = await _patient(client)
    admin = await make_user(session)
    await client.post(LOGIN, json={"identifier": EMAIL, "password": PASSWORD})

    path = f"/api/v1/admin/patients/{patient_id}/reset-code"
    assert (await client.post(path, json={"reason": ""})).status_code == 422
    issued = await client.post(path, json={"reason": "Messaged from their registered number"})
    assert issued.status_code == 200
    body = issued.json()
    assert body["phone"] == PHONE
    assert len(body["code"]) == 6

    audit = await session.scalar(
        select(AuditLog).where(AuditLog.action == "user.password_reset_code_issued")
    )
    assert audit is not None
    assert audit.actor_id == admin.id

    await client.post(LOGOUT)
    reset = await client.post(
        RESET, json={"phone": "03001112222", "code": body["code"], "new_password": NEW_PASSWORD}
    )
    assert reset.status_code == 200
    assert reset.json()["role"] == "PATIENT"

    wrong_kind = f"/api/v1/admin/patients/{admin.id}/reset-code"
    await client.post(LOGOUT)
    await client.post(LOGIN, json={"identifier": EMAIL, "password": PASSWORD})
    assert (await client.post(wrong_kind, json={"reason": "test"})).status_code == 404


async def test_physiotherapists_reset_the_same_way(
    client: AsyncClient, whatsapp: FakeWhatsApp
) -> None:
    assert (await client.post(REGISTER, json=PATIENT | {"role": "PROVIDER"})).status_code == 201
    await client.post(LOGOUT)
    assert (await client.post(SEND_CODE, json={"phone": PHONE})).status_code == 202
    reset = await client.post(
        RESET, json={"phone": PHONE, "code": _code(whatsapp), "new_password": NEW_PASSWORD}
    )
    assert reset.status_code == 200
    assert reset.json()["role"] == "PROVIDER"
