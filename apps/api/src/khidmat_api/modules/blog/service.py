"""Saving blog posts, and the published feed the website is built from."""

import re
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from khidmat_api.core.errors import ConflictError, NotFoundError
from khidmat_api.core.storage import Storage
from khidmat_api.modules.blog.models import (
    BlogCategory,
    BlogPost,
    BlogTranslation,
    Locale,
    PostStatus,
)
from khidmat_api.modules.blog.schemas import (
    BlogFeed,
    CategoryOut,
    ImageRef,
    PostDetail,
    PostIn,
    PostRow,
    PublicPost,
    TranslationIn,
    TranslationOut,
)
from khidmat_api.modules.files.models import FileAsset, FilePurpose
from khidmat_api.modules.identity.models import User

# Pictures inside a post body are written as ![alt](blog-image:<file id>). The website turns
# them into addresses on its own domain; the editor's preview into links to this API.
IMAGE_REF = re.compile(r"blog-image:([0-9a-fA-F-]{36})")


class SlugTakenError(ConflictError):
    code = "slug_taken"
    message = "Another post already uses this address. Change the URL slug."


class CategorySlugTakenError(ConflictError):
    code = "slug_taken"
    message = "Another category already uses this address."


def is_live(post: BlogPost, now: datetime | None = None) -> bool:
    return (
        post.status == PostStatus.PUBLISHED
        and post.publish_at is not None
        and post.publish_at <= (now or datetime.now(UTC))
    )


def _live_filter(now: datetime) -> list[ColumnElement[bool]]:
    return [
        BlogPost.status == PostStatus.PUBLISHED,
        BlogPost.publish_at.is_not(None),
        BlogPost.publish_at <= now,
    ]


async def require_post(session: AsyncSession, post_id: UUID) -> BlogPost:
    post = await session.get(BlogPost, post_id)
    if post is None:
        raise NotFoundError("This post was not found.")
    return post


async def _image(session: AsyncSession, file_id: UUID | None) -> FileAsset | None:
    if file_id is None:
        return None
    asset = await session.get(FileAsset, file_id)
    if asset is None or asset.purpose != FilePurpose.BLOG_IMAGE or asset.confirmed_at is None:
        return None
    return asset


def _ext(asset: FileAsset) -> str:
    return asset.storage_key.rsplit(".", 1)[-1]


async def _require_image(session: AsyncSession, file_id: UUID | None) -> None:
    if file_id is not None and await _image(session, file_id) is None:
        raise ConflictError("The cover picture isn't available. Please upload it again.")


async def _require_category(session: AsyncSession, category_id: UUID | None) -> None:
    if category_id is not None and await session.get(BlogCategory, category_id) is None:
        raise ConflictError("This category no longer exists. Choose another.")


async def _slug_free(session: AsyncSession, slug: str, post_id: UUID | None) -> None:
    query = select(BlogPost.id).where(BlogPost.slug == slug)
    if post_id is not None:
        query = query.where(BlogPost.id != post_id)
    if await session.scalar(query) is not None:
        raise SlugTakenError


def _clean_tags(tags: list[str]) -> list[str]:
    seen: dict[str, str] = {}
    for tag in tags:
        seen.setdefault(tag.casefold(), tag)
    return list(seen.values())


def _set_translation(post: BlogPost, locale: Locale, data: TranslationIn | None) -> bool:
    """Apply one language version. True when its reader-facing content changed."""
    current = post.translation(locale)
    if data is None:
        if current is None:
            return False
        post.translations.remove(current)
        return True
    values = data.model_dump()
    values["faqs"] = [faq.model_dump() for faq in data.faqs]
    if current is None:
        post.translations.append(BlogTranslation(locale=locale, **values))
        return True
    changed = (current.title, current.body, current.faqs) != (
        values["title"],
        values["body"],
        values["faqs"],
    )
    for field, value in values.items():
        setattr(current, field, value)
    return changed


async def save_post(
    session: AsyncSession, payload: PostIn, *, user: User, post: BlogPost | None = None
) -> tuple[BlogPost, bool]:
    """Create or update a post. Returns it and whether the public website must change."""
    await _slug_free(session, payload.slug, post.id if post else None)
    await _require_category(session, payload.category_id)
    await _require_image(session, payload.cover_image_id)

    now = datetime.now(UTC)
    was_live = post is not None and is_live(post, now)
    if post is None:
        post = BlogPost(created_by_id=user.id, translations=[])
        session.add(post)

    publish_at = payload.publish_at
    if payload.status == PostStatus.PUBLISHED and publish_at is None:
        # Keep the first publish date when a live post is saved again.
        publish_at = post.publish_at if was_live else now

    post.slug = payload.slug
    post.status = payload.status
    post.publish_at = publish_at
    post.category_id = payload.category_id
    post.tags = _clean_tags(payload.tags)
    post.cover_image_id = payload.cover_image_id
    post.focus_keyword = payload.focus_keyword or None
    post.author_name = payload.author_name
    post.author_title = payload.author_title or None
    post.reviewer_name = payload.reviewer_name or None
    post.reviewer_title = payload.reviewer_title or None
    _set_translation(post, Locale.EN, payload.en)
    _set_translation(post, Locale.UR, payload.ur)
    if payload.mark_updated and was_live:
        post.content_updated_at = now

    await session.flush()
    return post, was_live or is_live(post, now)


def _translation_out(translation: BlogTranslation | None) -> TranslationOut | None:
    return TranslationOut.model_validate(translation) if translation else None


async def post_detail(session: AsyncSession, storage: Storage, post: BlogPost) -> PostDetail:
    english = _translation_out(post.translation(Locale.EN))
    if english is None:  # Every save writes English, so this only guards bad data.
        raise NotFoundError("This post has no English version.")
    cover = await _image(session, post.cover_image_id)
    return PostDetail(
        id=post.id,
        slug=post.slug,
        status=post.status,
        publish_at=post.publish_at,
        live=is_live(post),
        category_id=post.category_id,
        tags=post.tags,
        cover_image_id=post.cover_image_id,
        cover_image_url=storage.download_url(cover.storage_key) if cover else None,
        focus_keyword=post.focus_keyword,
        author_name=post.author_name,
        author_title=post.author_title,
        reviewer_name=post.reviewer_name,
        reviewer_title=post.reviewer_title,
        content_updated_at=post.content_updated_at,
        created_at=post.created_at,
        updated_at=post.updated_at,
        en=english,
        ur=_translation_out(post.translation(Locale.UR)),
    )


async def list_posts(
    session: AsyncSession,
    *,
    status: PostStatus | None,
    search: str | None,
    offset: int,
    limit: int,
) -> tuple[list[PostRow], int]:
    filters: list[ColumnElement[bool]] = []
    if status is not None:
        filters.append(BlogPost.status == status)
    if search:
        pattern = f"%{search.strip()}%"
        matching = select(BlogTranslation.post_id).where(BlogTranslation.title.ilike(pattern))
        filters.append(or_(BlogPost.slug.ilike(pattern), BlogPost.id.in_(matching)))
    total = await session.scalar(select(func.count()).select_from(BlogPost).where(*filters))
    posts = await session.scalars(
        select(BlogPost)
        .where(*filters)
        .order_by(BlogPost.updated_at.desc(), BlogPost.id.desc())
        .offset(offset)
        .limit(limit)
    )
    categories = {c.id: c.name_en for c in await session.scalars(select(BlogCategory))}
    now = datetime.now(UTC)
    rows = []
    for post in posts:
        english = post.translation(Locale.EN)
        rows.append(
            PostRow(
                id=post.id,
                slug=post.slug,
                status=post.status,
                publish_at=post.publish_at,
                live=is_live(post, now),
                title=english.title if english else post.slug,
                has_urdu=post.translation(Locale.UR) is not None,
                category=categories.get(post.category_id) if post.category_id else None,
                author_name=post.author_name,
                updated_at=post.updated_at,
            )
        )
    return rows, total or 0


async def _image_refs(session: AsyncSession, ids: set[UUID]) -> dict[UUID, ImageRef]:
    if not ids:
        return {}
    assets = await session.scalars(
        select(FileAsset).where(
            FileAsset.id.in_(ids),
            FileAsset.purpose == FilePurpose.BLOG_IMAGE,
            FileAsset.confirmed_at.is_not(None),
        )
    )
    return {asset.id: ImageRef(id=asset.id, ext=_ext(asset)) for asset in assets}


def _body_images(post: BlogPost) -> set[UUID]:
    ids: set[UUID] = set()
    for translation in post.translations:
        for match in IMAGE_REF.finditer(translation.body):
            try:
                ids.add(UUID(match.group(1)))
            except ValueError:
                continue
    return ids


async def blog_feed(session: AsyncSession) -> BlogFeed:
    """Every live post with its content, newest first, for building the website."""
    now = datetime.now(UTC)
    categories = list(
        await session.scalars(
            select(BlogCategory).order_by(BlogCategory.position, BlogCategory.name_en)
        )
    )
    slugs = {category.id: category.slug for category in categories}
    posts = list(
        await session.scalars(
            select(BlogPost)
            .where(*_live_filter(now))
            .order_by(BlogPost.publish_at.desc(), BlogPost.id.desc())
        )
    )
    wanted: set[UUID] = set()
    for post in posts:
        wanted |= _body_images(post)
        if post.cover_image_id:
            wanted.add(post.cover_image_id)
    refs = await _image_refs(session, wanted)

    items = []
    for post in posts:
        english = _translation_out(post.translation(Locale.EN))
        if english is None or post.publish_at is None:
            continue
        used = _body_images(post) | ({post.cover_image_id} if post.cover_image_id else set())
        items.append(
            PublicPost(
                slug=post.slug,
                published_at=post.publish_at,
                updated_at=max(post.publish_at, post.content_updated_at or post.publish_at),
                category=slugs.get(post.category_id) if post.category_id else None,
                tags=post.tags,
                cover=refs.get(post.cover_image_id) if post.cover_image_id else None,
                author_name=post.author_name,
                author_title=post.author_title,
                reviewer_name=post.reviewer_name,
                reviewer_title=post.reviewer_title,
                en=english,
                ur=_translation_out(post.translation(Locale.UR)),
                images=sorted((refs[i] for i in used if i in refs), key=lambda ref: str(ref.id)),
            )
        )
    return BlogFeed(
        categories=[CategoryOut.model_validate(category) for category in categories],
        posts=items,
    )


async def public_image(session: AsyncSession, file_id: UUID) -> FileAsset:
    asset = await _image(session, file_id)
    if asset is None:
        raise NotFoundError("This picture was not found.")
    return asset


async def posts_became_live(session: AsyncSession, within: timedelta) -> int:
    """Scheduled posts whose time came in the given window, so the site needs a rebuild."""
    now = datetime.now(UTC)
    count = await session.scalar(
        select(func.count())
        .select_from(BlogPost)
        .where(*_live_filter(now), BlogPost.publish_at > now - within)
    )
    return count or 0


async def category_counts(session: AsyncSession) -> dict[UUID, int]:
    rows = await session.execute(
        select(BlogPost.category_id, func.count())
        .where(BlogPost.category_id.is_not(None))
        .group_by(BlogPost.category_id)
    )
    return {category_id: count for category_id, count in rows if category_id}


async def require_category(session: AsyncSession, category_id: UUID) -> BlogCategory:
    category = await session.get(BlogCategory, category_id)
    if category is None:
        raise NotFoundError("This category was not found.")
    return category


async def category_slug_free(session: AsyncSession, slug: str, category_id: UUID | None) -> None:
    query = select(BlogCategory.id).where(BlogCategory.slug == slug)
    if category_id is not None:
        query = query.where(BlogCategory.id != category_id)
    if await session.scalar(query) is not None:
        raise CategorySlugTakenError
