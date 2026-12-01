"""Testimonials: patients send feedback, the team adds and approves it, the website lists it."""

from uuid import UUID

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.modules.audit.models import AuditLog
from khidmat_api.modules.testimonials import models
from tests.test_auth import CREDENTIALS, LOGIN, make_user

PUBLIC = "/api/v1/testimonials"
ADMIN = "/api/v1/admin/testimonials"
FEEDBACK = {
    "name": "Ayesha K.",
    "phone": "0300-1234567",
    "area": "DHA",
    "service": "Stroke rehab",
    "rating": 5,
    "quote": "The physio was on time and very patient with my father.",
    "consent": True,
}
MANUAL = {
    "name": "Bilal R.",
    "area": "Johar Town",
    "rating": 5,
    "quote": "Knee pain is much better after six sessions at home.",
    "source": "WHATSAPP",
    "consent": True,
    "note": "WhatsApp chat, 1 Dec",
}


@pytest.fixture
async def admin(client: AsyncClient, session: AsyncSession) -> AsyncClient:
    await make_user(session)
    assert (await client.post(LOGIN, json=CREDENTIALS)).status_code == 200
    return client


async def test_website_feedback_waits_for_approval(
    client: AsyncClient, session: AsyncSession
) -> None:
    sent = await client.post(PUBLIC, json=FEEDBACK)
    assert sent.status_code == 201

    saved = await session.scalar(select(models.Testimonial))
    assert saved is not None
    assert saved.status is models.TestimonialStatus.PENDING
    assert saved.source is models.TestimonialSource.WEBSITE
    assert saved.phone == "+923001234567"
    assert (await client.get(PUBLIC)).json() == []


async def test_honeypot_is_dropped(client: AsyncClient, session: AsyncSession) -> None:
    sent = await client.post(PUBLIC, json=FEEDBACK | {"website": "spam.example"})
    assert sent.status_code == 201
    assert await session.scalar(select(func.count()).select_from(models.Testimonial)) == 0


@pytest.mark.parametrize(
    ("field", "value"), [("rating", 0), ("rating", 6), ("quote", "short"), ("phone", "123")]
)
async def test_invalid_feedback_is_rejected(client: AsyncClient, field: str, value: object) -> None:
    response = await client.post(PUBLIC, json=FEEDBACK | {field: value})
    assert response.status_code == 422


async def test_admin_adds_whatsapp_feedback_and_it_is_public(
    admin: AsyncClient, session: AsyncSession
) -> None:
    added = await admin.post(ADMIN, json=MANUAL)
    assert added.status_code == 201
    body = added.json()
    assert body["status"] == "PUBLISHED"
    assert body["published_at"] is not None

    public = (await admin.get(PUBLIC)).json()
    assert [item["name"] for item in public] == ["Bilal R."]
    # Private details never reach the website.
    assert "phone" not in public[0]
    assert "note" not in public[0]
    saved = await session.get(models.Testimonial, UUID(body["id"]))
    assert saved is not None
    assert saved.added_by_id is not None
    action = await session.scalar(select(AuditLog.action).where(AuditLog.entity_id == body["id"]))
    assert action == "testimonial.added"


async def test_cannot_publish_without_consent(admin: AsyncClient) -> None:
    refused = await admin.post(ADMIN, json=MANUAL | {"consent": False})
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "consent_required"

    draft = await admin.post(ADMIN, json=MANUAL | {"consent": False, "publish": False})
    assert draft.status_code == 201
    assert draft.json()["status"] == "PENDING"
    still = await admin.patch(f"{ADMIN}/{draft.json()['id']}", json={"status": "PUBLISHED"})
    assert still.status_code == 409


async def test_approve_edit_hide_and_delete(admin: AsyncClient) -> None:
    await admin.post(PUBLIC, json=FEEDBACK)
    pending = (await admin.get(ADMIN, params={"status": "PENDING"})).json()
    assert pending["total"] == 1
    item_id = UUID(pending["items"][0]["id"])

    approved = await admin.patch(
        f"{ADMIN}/{item_id}", json={"status": "PUBLISHED", "quote": "On time and very patient."}
    )
    assert approved.status_code == 200
    assert approved.json()["quote"] == "On time and very patient."
    assert len((await admin.get(PUBLIC)).json()) == 1

    # Taking consent back takes it off the website.
    withdrawn = await admin.patch(f"{ADMIN}/{item_id}", json={"consent": False})
    assert withdrawn.json()["status"] == "HIDDEN"
    assert (await admin.get(PUBLIC)).json() == []

    deleted = await admin.delete(f"{ADMIN}/{item_id}")
    assert deleted.status_code == 204
    assert (await admin.get(ADMIN)).json()["total"] == 0
    missing = await admin.patch(f"{ADMIN}/{item_id}", json={"status": "HIDDEN"})
    assert missing.status_code == 404


async def test_admin_endpoints_need_sign_in(client: AsyncClient) -> None:
    assert (await client.get(ADMIN)).status_code == 401
    assert (await client.post(ADMIN, json=MANUAL)).status_code == 401


async def test_public_list_says_how_feedback_was_given(admin: AsyncClient) -> None:
    await admin.post(ADMIN, json=MANUAL | {"source": "PHONE"})
    public = (await admin.get(PUBLIC)).json()
    assert public[0]["source"] == "PHONE"
