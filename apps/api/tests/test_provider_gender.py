"""Staff correcting a physiotherapist's gender after a mistake at sign-up."""

from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.modules.audit.models import AuditLog
from khidmat_api.modules.providers.models import Provider, ProviderStatus
from tests.test_auth import EMAIL, LOGIN, PASSWORD, make_user
from tests.test_signup_reminders import _physio


async def test_staff_correct_a_wrong_gender_and_it_is_audited(
    client: AsyncClient, session: AsyncSession
) -> None:
    user = await _physio(session, "+923001000005", "Dr Ehsan", ProviderStatus.PENDING)
    provider = await session.scalar(select(Provider).where(Provider.user_id == user.id))
    assert provider is not None
    await make_user(session)
    await client.post(LOGIN, json={"identifier": EMAIL, "password": PASSWORD})
    path = f"/api/v1/admin/providers/{provider.id}/gender"

    assert (await client.post(path, json={"gender": "MALE", "reason": ""})).status_code == 422
    changed = await client.post(
        path, json={"gender": "MALE", "reason": "Called him; he picked Female by mistake"}
    )
    assert changed.status_code == 200
    assert changed.json() == {"gender": "MALE", "mismatched_orders": 0}
    await session.refresh(provider)
    assert provider.gender == "MALE"
    assert provider.status == ProviderStatus.PENDING, "The application stays where it was"

    same = await client.post(path, json={"gender": "MALE", "reason": "again"})
    assert same.status_code == 409

    audit = await session.scalar(
        select(AuditLog).where(AuditLog.action == "provider.gender_changed")
    )
    assert audit is not None
    assert audit.metadata_ == {
        "from": "FEMALE",
        "to": "MALE",
        "reason": "Called him; he picked Female by mistake",
    }
