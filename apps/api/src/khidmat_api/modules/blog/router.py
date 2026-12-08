"""Blog endpoints: the feed the website is built from, and the team's editor."""

import hmac
from datetime import timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Query, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select, update

from khidmat_api.core.database import SessionDep
from khidmat_api.core.errors import NotFoundError
from khidmat_api.core.pagination import Page, PageParamsDep
from khidmat_api.core.requests import client_ip
from khidmat_api.modules.audit.service import record_audit
from khidmat_api.modules.blog.models import BlogCategory, BlogPost, PostStatus
from khidmat_api.modules.blog.schemas import (
    AdminCategory,
    BlogFeed,
    CategoryIn,
    CategoryOut,
    PostDetail,
    PostIn,
    PostRow,
    SavedPost,
    SiteUpdate,
    TranslateRequest,
    TranslationIn,
)
from khidmat_api.modules.blog.service import (
    blog_feed,
    category_counts,
    category_slug_free,
    is_live,
    list_posts,
    post_detail,
    posts_became_live,
    public_image,
    require_category,
    require_post,
    save_post,
)
from khidmat_api.modules.blog.site import SiteBuilder, get_site_builder, rebuild_site
from khidmat_api.modules.blog.translate import Translator, get_translator
from khidmat_api.modules.files.router import StorageDep
from khidmat_api.modules.identity.dependencies import BlogManagerDep, SettingsDep

public_router = APIRouter(prefix="/blog", tags=["blog"])
admin_router = APIRouter(prefix="/admin/blog", tags=["admin"])

SiteBuilderDep = Annotated[SiteBuilder, Depends(get_site_builder)]
TranslatorDep = Annotated[Translator, Depends(get_translator)]

# The scheduled rebuild runs once a day; a little overlap means no post is ever missed.
_SCHEDULE_WINDOW = timedelta(hours=26)


@public_router.get("/feed", summary="Every published post, for building the website")
async def feed(session: SessionDep, response: Response) -> BlogFeed:
    response.headers["Cache-Control"] = "public, max-age=60"
    return await blog_feed(session)


@public_router.get(
    "/images/{file_id}",
    summary="A blog picture",
    response_class=RedirectResponse,
    status_code=status.HTTP_307_TEMPORARY_REDIRECT,
)
async def image(file_id: UUID, session: SessionDep, storage: StorageDep) -> RedirectResponse:
    asset = await public_image(session, file_id)
    # The storage link lasts five minutes, so browsers may reuse this redirect for four.
    return RedirectResponse(
        storage.download_url(asset.storage_key),
        status_code=status.HTTP_307_TEMPORARY_REDIRECT,
        headers={"Cache-Control": "public, max-age=240"},
    )


@public_router.get("/cron/publish-due", summary="Rebuild the website for scheduled posts")
async def publish_due(
    session: SessionDep,
    settings: SettingsDep,
    builder: SiteBuilderDep,
    authorization: Annotated[str | None, Header()] = None,
) -> dict[str, object]:
    secret = settings.cron_secret
    expected = f"Bearer {secret.get_secret_value()}" if secret else None
    if expected is None or not hmac.compare_digest(authorization or "", expected):
        raise NotFoundError
    due = await posts_became_live(session, _SCHEDULE_WINDOW)
    site = await rebuild_site(builder) if due else "not_needed"
    return {"due": due, "site_update": site}


@admin_router.get("/status", summary="Whether rebuilding and translation are set up")
async def blog_status(
    _: BlogManagerDep, builder: SiteBuilderDep, translator: TranslatorDep
) -> dict[str, bool]:
    return {"site_rebuild": builder.enabled, "translation": translator.enabled}


@admin_router.get("/posts", summary="All posts, recently edited first")
async def admin_list_posts(
    _: BlogManagerDep,
    session: SessionDep,
    params: PageParamsDep,
    status: PostStatus | None = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
) -> Page[PostRow]:
    rows, total = await list_posts(
        session, status=status, search=q, offset=params.offset, limit=params.page_size
    )
    return Page(items=rows, total=total, page=params.page, page_size=params.page_size)


@admin_router.get("/posts/{post_id}", summary="One post with both languages")
async def admin_get_post(
    post_id: UUID, _: BlogManagerDep, session: SessionDep, storage: StorageDep
) -> PostDetail:
    return await post_detail(session, storage, await require_post(session, post_id))


async def _finish_save(
    post_id: UUID,
    action: str,
    public_change: bool,
    admin_id: UUID,
    session: SessionDep,
    storage: StorageDep,
    builder: SiteBuilder,
    ip_address: str,
) -> SavedPost:
    post = await require_post(session, post_id)
    record_audit(
        session,
        actor_id=admin_id,
        action=action,
        entity_type="blog_post",
        entity_id=str(post.id),
        metadata={"slug": post.slug, "status": post.status.value},
        ip_address=ip_address,
    )
    await session.commit()
    # The database sets updated_at on save, so read it back before showing the post.
    await session.refresh(post)
    site = await rebuild_site(builder) if public_change else "not_needed"
    return SavedPost(
        post=await post_detail(session, storage, post), site_update=SiteUpdate(status=site)
    )


@admin_router.post("/posts", status_code=status.HTTP_201_CREATED, summary="Create a post")
async def admin_create_post(
    payload: PostIn,
    admin: BlogManagerDep,
    session: SessionDep,
    storage: StorageDep,
    builder: SiteBuilderDep,
    request: Request,
    settings: SettingsDep,
) -> SavedPost:
    post, public_change = await save_post(session, payload, user=admin)
    return await _finish_save(
        post.id,
        "blog_post.created",
        public_change,
        admin.id,
        session,
        storage,
        builder,
        client_ip(request, settings),
    )


@admin_router.put("/posts/{post_id}", summary="Save a post")
async def admin_update_post(
    post_id: UUID,
    payload: PostIn,
    admin: BlogManagerDep,
    session: SessionDep,
    storage: StorageDep,
    builder: SiteBuilderDep,
    request: Request,
    settings: SettingsDep,
) -> SavedPost:
    existing = await require_post(session, post_id)
    post, public_change = await save_post(session, payload, user=admin, post=existing)
    return await _finish_save(
        post.id,
        "blog_post.updated",
        public_change,
        admin.id,
        session,
        storage,
        builder,
        client_ip(request, settings),
    )


@admin_router.delete("/posts/{post_id}", summary="Delete a post")
async def admin_delete_post(
    post_id: UUID,
    admin: BlogManagerDep,
    session: SessionDep,
    builder: SiteBuilderDep,
    request: Request,
    settings: SettingsDep,
) -> SiteUpdate:
    post = await require_post(session, post_id)
    was_live = is_live(post)
    record_audit(
        session,
        actor_id=admin.id,
        action="blog_post.deleted",
        entity_type="blog_post",
        entity_id=str(post.id),
        metadata={"slug": post.slug},
        ip_address=client_ip(request, settings),
    )
    await session.delete(post)
    await session.commit()
    return SiteUpdate(status=await rebuild_site(builder) if was_live else "not_needed")


@admin_router.post("/translate", summary="Draft the Urdu version of a post")
async def admin_translate(
    payload: TranslateRequest, _: BlogManagerDep, translator: TranslatorDep
) -> TranslationIn:
    return await translator.to_urdu(payload.source)


@admin_router.post("/site-update", summary="Rebuild the website now")
async def admin_site_update(_: BlogManagerDep, builder: SiteBuilderDep) -> SiteUpdate:
    return SiteUpdate(status=await rebuild_site(builder))


@admin_router.get("/categories", summary="Blog categories")
async def admin_list_categories(_: BlogManagerDep, session: SessionDep) -> list[AdminCategory]:
    counts = await category_counts(session)
    rows = await session.scalars(
        select(BlogCategory).order_by(BlogCategory.position, BlogCategory.name_en)
    )
    return [
        AdminCategory(
            **CategoryOut.model_validate(row).model_dump(), post_count=counts.get(row.id, 0)
        )
        for row in rows
    ]


def _apply_category(category: BlogCategory, payload: CategoryIn) -> None:
    category.slug = payload.slug
    category.name_en = payload.name_en
    category.name_ur = payload.name_ur or None
    category.description_en = payload.description_en or None
    category.description_ur = payload.description_ur or None
    category.position = payload.position


@admin_router.post(
    "/categories", status_code=status.HTTP_201_CREATED, summary="Add a blog category"
)
async def admin_create_category(
    payload: CategoryIn, _: BlogManagerDep, session: SessionDep
) -> SiteUpdate:
    await category_slug_free(session, payload.slug, None)
    category = BlogCategory()
    _apply_category(category, payload)
    session.add(category)
    await session.commit()
    # An empty category has no page yet, so nothing public changes.
    return SiteUpdate(status="not_needed")


@admin_router.put("/categories/{category_id}", summary="Edit a blog category")
async def admin_update_category(
    category_id: UUID,
    payload: CategoryIn,
    _: BlogManagerDep,
    session: SessionDep,
    builder: SiteBuilderDep,
) -> SiteUpdate:
    category = await require_category(session, category_id)
    await category_slug_free(session, payload.slug, category_id)
    _apply_category(category, payload)
    await session.commit()
    return SiteUpdate(status=await rebuild_site(builder))


@admin_router.delete("/categories/{category_id}", summary="Delete a blog category")
async def admin_delete_category(
    category_id: UUID, _: BlogManagerDep, session: SessionDep, builder: SiteBuilderDep
) -> SiteUpdate:
    category = await require_category(session, category_id)
    # Its posts stay, without a category.
    await session.execute(
        update(BlogPost)
        .where(BlogPost.category_id == category_id)
        .values(category_id=None)
        .execution_options(synchronize_session="fetch")
    )
    await session.delete(category)
    await session.commit()
    return SiteUpdate(status=await rebuild_site(builder))
