"""Blog: the editor, publishing and scheduling, the website feed, pictures and translation."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from pydantic import SecretStr
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.modules.blog.schemas import TranslationIn
from khidmat_api.modules.blog.translate import NoTranslator
from tests.test_auth import CREDENTIALS, LOGIN, make_user
from tests.test_marketplace import PNG, _upload

API = "/api/v1"
ADMIN = f"{API}/admin/blog"
FEED = f"{API}/blog/feed"


class FakeSite:
    enabled = True

    def __init__(self) -> None:
        self.rebuilds = 0

    async def rebuild(self) -> bool:
        self.rebuilds += 1
        return True


class FakeTranslator:
    enabled = True

    async def to_urdu(self, source: TranslationIn) -> TranslationIn:
        return source.model_copy(update={"title": "کمر درد کی ورزشیں", "body": "## ورزش\n\nمتن"})


@pytest.fixture
async def admin(client: AsyncClient, session: AsyncSession) -> AsyncClient:
    await make_user(session)
    assert (await client.post(LOGIN, json=CREDENTIALS)).status_code == 200
    return client


@pytest.fixture
def site(app: FastAPI) -> FakeSite:
    fake = FakeSite()
    app.state.site_builder = fake
    return fake


def _post(**extra: Any) -> dict[str, Any]:
    return {
        "slug": "back-pain-exercises-at-home",
        "author_name": "Khidmat Care Team",
        "reviewer_name": "Dr Sana",
        "reviewer_title": "DPT, Senior Physiotherapist",
        "tags": ["Back pain", "back pain", "Exercises"],
        "en": {
            "title": "Back pain exercises you can do at home",
            "excerpt": "Five gentle exercises that ease lower back pain, and when to see a physio.",
            "body": "## Why it hurts\n\nText.\n\n## Exercises\n\n1. Cat and camel",
            "faqs": [{"question": "How often?", "answer": "Twice a day, gently."}],
        },
        **extra,
    }


async def _create(admin: AsyncClient, **extra: Any) -> dict[str, Any]:
    response = await admin.post(f"{ADMIN}/posts", json=_post(**extra))
    assert response.status_code == 201, response.text
    return dict(response.json())


async def test_a_draft_stays_off_the_website(admin: AsyncClient, site: FakeSite) -> None:
    saved = await _create(admin)
    assert saved["post"]["status"] == "DRAFT"
    assert saved["post"]["live"] is False
    assert saved["site_update"]["status"] == "not_needed"
    assert site.rebuilds == 0
    assert (await admin.get(FEED)).json()["posts"] == []
    assert saved["post"]["tags"] == ["Back pain", "Exercises"], "Duplicate tags are dropped"


async def test_publishing_rebuilds_the_site_and_fills_the_feed(
    admin: AsyncClient, site: FakeSite
) -> None:
    category = await admin.post(
        f"{ADMIN}/categories",
        json={"slug": "back-and-neck", "name_en": "Back and neck", "name_ur": "کمر اور گردن"},
    )
    assert category.status_code == 201, category.text
    category_id = (await admin.get(f"{ADMIN}/categories")).json()[0]["id"]

    saved = await _create(admin, status="PUBLISHED", category_id=category_id)
    assert saved["post"]["live"] is True
    assert saved["site_update"]["status"] == "started"
    assert site.rebuilds == 1

    feed = (await admin.get(FEED)).json()
    assert [c["slug"] for c in feed["categories"]] == ["back-and-neck"]
    [post] = feed["posts"]
    assert post["slug"] == "back-pain-exercises-at-home"
    assert post["category"] == "back-and-neck"
    assert post["ur"] is None
    assert post["en"]["faqs"][0]["question"] == "How often?"
    assert post["reviewer_title"] == "DPT, Senior Physiotherapist"
    assert post["updated_at"] == post["published_at"]

    listed = (await admin.get(f"{ADMIN}/categories")).json()
    assert listed[0]["post_count"] == 1


async def test_a_scheduled_post_waits_for_its_time(
    admin: AsyncClient, site: FakeSite, app: FastAPI
) -> None:
    later = datetime.now(UTC) + timedelta(days=2)
    saved = await _create(admin, status="PUBLISHED", publish_at=later.isoformat())
    assert saved["post"]["live"] is False
    assert site.rebuilds == 0
    assert (await admin.get(FEED)).json()["posts"] == []

    rows = (await admin.get(f"{ADMIN}/posts")).json()["items"]
    assert rows[0]["status"] == "PUBLISHED"
    assert rows[0]["live"] is False


async def test_daily_job_rebuilds_only_when_a_post_went_live(
    admin: AsyncClient, site: FakeSite, app: FastAPI
) -> None:
    job = f"{API}/blog/cron/publish-due"
    assert (await admin.get(job)).status_code == 404, "Hidden without a secret"
    app.state.settings.cron_secret = SecretStr("cron-secret-value")
    assert (await admin.get(job, headers={"Authorization": "Bearer wrong"})).status_code == 404
    auth = {"Authorization": "Bearer cron-secret-value"}
    assert (await admin.get(job, headers=auth)).json() == {"due": 0, "site_update": "not_needed"}

    earlier = datetime.now(UTC) - timedelta(hours=3)
    await _create(admin, status="PUBLISHED", publish_at=earlier.isoformat())
    site.rebuilds = 0
    assert (await admin.get(job, headers=auth)).json() == {"due": 1, "site_update": "started"}
    assert site.rebuilds == 1


async def test_editing_a_live_post_keeps_its_date_and_can_mark_it_updated(
    admin: AsyncClient, site: FakeSite
) -> None:
    saved = await _create(admin, status="PUBLISHED")
    post_id = saved["post"]["id"]
    first = saved["post"]["publish_at"]

    edited = _post(status="PUBLISHED", mark_updated=True)
    edited["en"]["body"] += "\n\n2. Bridges"
    response = await admin.put(f"{ADMIN}/posts/{post_id}", json=edited)
    assert response.status_code == 200, response.text
    assert response.json()["post"]["publish_at"] == first
    assert response.json()["post"]["content_updated_at"] is not None
    [post] = (await admin.get(FEED)).json()["posts"]
    assert post["updated_at"] > post["published_at"]
    assert site.rebuilds == 2


async def test_urdu_version_is_saved_and_removed(admin: AsyncClient, site: FakeSite) -> None:
    urdu = {
        "title": "گھر پر کمر درد کی ورزشیں",
        "excerpt": "کمر کے نچلے حصے کے درد کے لیے پانچ آسان ورزشیں۔",
        "body": "## درد کیوں ہوتا ہے\n\nمتن",
    }
    saved = await _create(admin, status="PUBLISHED", ur=urdu)
    [post] = (await admin.get(FEED)).json()["posts"]
    assert post["ur"]["title"] == urdu["title"]

    response = await admin.put(
        f"{ADMIN}/posts/{saved['post']['id']}", json=_post(status="PUBLISHED", ur=None)
    )
    assert response.json()["post"]["ur"] is None


async def test_slugs_are_unique_and_tidy(admin: AsyncClient, site: FakeSite) -> None:
    await _create(admin)
    taken = await admin.post(f"{ADMIN}/posts", json=_post())
    assert taken.status_code == 409
    assert taken.json()["error"]["code"] == "slug_taken"
    bad = await admin.post(f"{ADMIN}/posts", json=_post(slug="Back Pain!"))
    assert bad.status_code == 422
    reserved = await admin.post(f"{ADMIN}/posts", json=_post(slug="category"))
    assert reserved.status_code == 422, "The blog's own pages use this address"


async def test_unpublishing_and_deleting_rebuild_the_site(
    admin: AsyncClient, site: FakeSite
) -> None:
    saved = await _create(admin, status="PUBLISHED")
    post_id = saved["post"]["id"]
    archived = await admin.put(f"{ADMIN}/posts/{post_id}", json=_post(status="ARCHIVED"))
    assert archived.json()["site_update"]["status"] == "started"
    assert (await admin.get(FEED)).json()["posts"] == []

    gone = await admin.delete(f"{ADMIN}/posts/{post_id}")
    assert gone.json()["status"] == "not_needed", "It was already off the website"
    assert (await admin.get(f"{ADMIN}/posts/{post_id}")).status_code == 404


async def test_pictures_are_listed_and_served(admin: AsyncClient, site: FakeSite) -> None:
    cover = await _upload(admin, "BLOG_IMAGE", "image/png", PNG)
    inline = await _upload(admin, "BLOG_IMAGE", "image/png", PNG)
    post = _post(status="PUBLISHED", cover_image_id=cover)
    post["en"]["body"] += f"\n\n![Cat and camel stretch](blog-image:{inline})"
    post["en"]["cover_alt"] = "A physio guiding a back stretch"
    saved = await admin.post(f"{ADMIN}/posts", json=post)
    assert saved.status_code == 201, saved.text
    assert saved.json()["post"]["cover_image_url"]

    [item] = (await admin.get(FEED)).json()["posts"]
    assert item["cover"] == {"id": cover, "ext": "png"}
    assert {image["id"] for image in item["images"]} == {cover, inline}

    served = await admin.get(f"{API}/blog/images/{inline}")
    assert served.status_code == 307
    assert served.headers["location"]


async def test_a_cover_must_be_a_blog_picture(admin: AsyncClient, site: FakeSite) -> None:
    other = await _upload(admin, "PROVIDER_PHOTO", "image/png", PNG)
    response = await admin.post(f"{ADMIN}/posts", json=_post(cover_image_id=other))
    assert response.status_code == 409
    assert (await admin.get(f"{API}/blog/images/{other}")).status_code == 404


async def test_translation(admin: AsyncClient, app: FastAPI) -> None:
    source = _post()["en"]
    app.state.translator = FakeTranslator()
    drafted = await admin.post(f"{ADMIN}/translate", json={"source": source})
    assert drafted.status_code == 200, drafted.text
    assert drafted.json()["title"] == "کمر درد کی ورزشیں"

    app.state.translator = NoTranslator()
    missing = await admin.post(f"{ADMIN}/translate", json={"source": source})
    assert missing.status_code == 503
    assert "ANTHROPIC_API_KEY" in missing.json()["error"]["message"]
    status = (await admin.get(f"{ADMIN}/status")).json()
    assert status["translation"] is False


async def test_without_a_deploy_hook_staff_are_told(admin: AsyncClient) -> None:
    saved = await _create(admin, status="PUBLISHED")
    assert saved["site_update"]["status"] == "not_configured"
    assert (await admin.post(f"{ADMIN}/site-update")).json()["status"] == "not_configured"


async def test_deleting_a_category_keeps_its_posts(admin: AsyncClient, site: FakeSite) -> None:
    await admin.post(f"{ADMIN}/categories", json={"slug": "stroke", "name_en": "Stroke"})
    category_id = (await admin.get(f"{ADMIN}/categories")).json()[0]["id"]
    saved = await _create(admin, status="PUBLISHED", category_id=category_id)
    assert (await admin.delete(f"{ADMIN}/categories/{category_id}")).status_code == 200
    post = (await admin.get(f"{ADMIN}/posts/{saved['post']['id']}")).json()
    assert post["category_id"] is None


async def test_blog_admin_needs_sign_in(client: AsyncClient) -> None:
    assert (await client.get(f"{ADMIN}/posts")).status_code == 401
    assert (await client.get(FEED)).status_code == 200
