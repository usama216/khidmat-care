"""Staff opening a patient's or physio's account to help them, without knowing their password."""

from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.modules.audit.models import AuditLog
from khidmat_api.modules.identity.dependencies import ACCESS_COOKIE
from khidmat_api.modules.identity.models import Role
from tests.test_auth import CREDENTIALS, LOGIN, ME, PASSWORD, make_user

STOP = "/api/v1/auth/impersonation/stop"
CHANGE_PASSWORD = "/api/v1/auth/change-password"


def impersonate(user_id: object) -> str:
    return f"/api/v1/admin/users/{user_id}/impersonate"


async def test_admin_opens_a_patient_account_and_comes_back(
    client: AsyncClient, session: AsyncSession
) -> None:
    admin = await make_user(session)
    patient = await make_user(
        session, email="patient@khidmat.example", phone="+923001110001", role=Role.PATIENT
    )
    assert (await client.post(LOGIN, json=CREDENTIALS)).status_code == 200

    opened = await client.post(impersonate(patient.id))
    assert opened.status_code == 200
    # Only the access cookie changes. The admin's own refresh cookie stays for the way back.
    cookies = opened.headers.get_list("set-cookie")
    assert len(cookies) == 1
    assert cookies[0].startswith(ACCESS_COOKIE)
    assert "Max-Age=3600" in cookies[0]

    me = (await client.get(ME)).json()
    assert me["id"] == str(patient.id)
    assert me["role"] == "PATIENT"
    assert me["impersonator"]["id"] == str(admin.id)

    # The password stays the owner's alone.
    refused = await client.post(
        CHANGE_PASSWORD, json={"current_password": PASSWORD, "new_password": "a new long password"}
    )
    assert refused.status_code == 403

    back = await client.post(STOP)
    assert back.status_code == 200
    assert back.json()["id"] == str(admin.id)
    me = (await client.get(ME)).json()
    assert me["id"] == str(admin.id)
    assert me["impersonator"] is None

    actions = list(
        await session.scalars(
            select(AuditLog.action)
            .where(AuditLog.entity_id == str(patient.id))
            .order_by(AuditLog.created_at)
        )
    )
    assert actions == ["user.impersonation_started", "user.impersonation_ended"]


async def test_staff_accounts_cannot_be_opened(client: AsyncClient, session: AsyncSession) -> None:
    await make_user(session)
    other = await make_user(
        session, email="ops@khidmat.example", phone="+923001110002", role=Role.OPERATIONS
    )
    assert (await client.post(LOGIN, json=CREDENTIALS)).status_code == 200
    refused = await client.post(impersonate(other.id))
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "impersonation_not_allowed"


async def test_only_admins_can_open_accounts(client: AsyncClient, session: AsyncSession) -> None:
    await make_user(session, role=Role.SUPPORT)
    patient = await make_user(
        session, email="patient@khidmat.example", phone="+923001110001", role=Role.PATIENT
    )
    assert (await client.post(LOGIN, json=CREDENTIALS)).status_code == 200
    assert (await client.post(impersonate(patient.id))).status_code == 403


async def test_suspending_the_admin_ends_it_at_once(
    client: AsyncClient, session: AsyncSession
) -> None:
    admin = await make_user(session)
    patient = await make_user(
        session, email="patient@khidmat.example", phone="+923001110001", role=Role.PATIENT
    )
    assert (await client.post(LOGIN, json=CREDENTIALS)).status_code == 200
    assert (await client.post(impersonate(patient.id))).status_code == 200

    admin.is_active = False
    await session.flush()
    assert (await client.get(ME)).status_code == 401


async def test_stop_needs_an_opened_account(client: AsyncClient, session: AsyncSession) -> None:
    await make_user(session)
    assert (await client.post(LOGIN, json=CREDENTIALS)).status_code == 200
    assert (await client.post(STOP)).status_code == 409
