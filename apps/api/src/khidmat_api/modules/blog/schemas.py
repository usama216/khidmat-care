"""Request and response shapes for the blog."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints, field_validator

from khidmat_api.modules.blog.models import PostStatus

RESERVED_SLUGS = frozenset({"page", "category", "rss"})

# The address of the post, shared by both languages, e.g. "back-pain-exercises-at-home".
Slug = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
    ),
]
CategorySlug = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, max_length=80, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
    ),
]


def _text(min_length: int, max_length: int) -> object:
    return StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)


Title = Annotated[str, _text(3, 160)]
Excerpt = Annotated[str, _text(10, 320)]
Body = Annotated[str, _text(1, 200_000)]
MetaTitle = Annotated[str, _text(0, 160)]
MetaDescription = Annotated[str, _text(0, 320)]
Alt = Annotated[str, _text(0, 200)]
Name = Annotated[str, _text(2, 80)]
Credential = Annotated[str, _text(0, 120)]
Tag = Annotated[str, _text(1, 40)]
Keyword = Annotated[str, _text(0, 80)]


class Faq(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: Annotated[str, _text(3, 300)]
    answer: Annotated[str, _text(3, 3000)]


class TranslationIn(BaseModel):
    """One language version of a post. Empty optional fields fall back to the title and excerpt."""

    model_config = ConfigDict(extra="forbid")

    title: Title
    excerpt: Excerpt
    body: Body
    meta_title: MetaTitle | None = None
    meta_description: MetaDescription | None = None
    cover_alt: Alt | None = None
    faqs: Annotated[list[Faq], Field(max_length=20)] = []


class TranslationOut(TranslationIn):
    model_config = ConfigDict(from_attributes=True)


class PostIn(BaseModel):
    """The whole post as the editor saves it."""

    model_config = ConfigDict(extra="forbid")

    slug: Slug
    status: PostStatus = PostStatus.DRAFT
    # Empty when publishing means now. A future time schedules the post.
    publish_at: AwareDatetime | None = None
    category_id: UUID | None = None
    tags: Annotated[list[Tag], Field(max_length=12)] = []
    cover_image_id: UUID | None = None
    focus_keyword: Keyword | None = None
    author_name: Name
    author_title: Credential | None = None
    reviewer_name: Name | None = None
    reviewer_title: Credential | None = None
    en: TranslationIn
    ur: TranslationIn | None = None
    # Tick when the content really changed, so the post shows a new "Updated" date.
    mark_updated: bool = False

    @field_validator("slug")
    @classmethod
    def _not_reserved(cls, value: str) -> str:
        # The blog's own pages live at /blog/page/2/ and /blog/category/...
        if value in RESERVED_SLUGS:
            raise ValueError(f'"{value}" is used by the blog itself. Choose another URL slug.')
        return value


class SiteUpdate(BaseModel):
    # started: the website is rebuilding and shows the change in a few minutes.
    # not_needed: nothing public changed. not_configured: no deploy hook is set. failed: try again.
    status: str


class PostRow(BaseModel):
    id: UUID
    slug: str
    status: PostStatus
    publish_at: datetime | None
    live: bool
    title: str
    has_urdu: bool
    category: str | None
    author_name: str
    updated_at: datetime


class PostDetail(BaseModel):
    id: UUID
    slug: str
    status: PostStatus
    publish_at: datetime | None
    live: bool
    category_id: UUID | None
    tags: list[str]
    cover_image_id: UUID | None
    cover_image_url: str | None
    focus_keyword: str | None
    author_name: str
    author_title: str | None
    reviewer_name: str | None
    reviewer_title: str | None
    content_updated_at: datetime | None
    created_at: datetime
    updated_at: datetime
    en: TranslationOut
    ur: TranslationOut | None


class SavedPost(BaseModel):
    post: PostDetail
    site_update: SiteUpdate


class CategoryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    slug: CategorySlug
    name_en: Annotated[str, _text(2, 80)]
    name_ur: Annotated[str, _text(0, 80)] | None = None
    description_en: Annotated[str, _text(0, 1000)] | None = None
    description_ur: Annotated[str, _text(0, 1000)] | None = None
    position: int = 0


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    slug: str
    name_en: str
    name_ur: str | None
    description_en: str | None
    description_ur: str | None
    position: int


class AdminCategory(CategoryOut):
    post_count: int


class ImageRef(BaseModel):
    id: UUID
    # File extension, e.g. "webp", so the website can save the picture under the right name.
    ext: str


class PublicPost(BaseModel):
    """Everything the website needs to build one post page, in both languages."""

    slug: str
    published_at: datetime
    updated_at: datetime
    category: str | None
    tags: list[str]
    cover: ImageRef | None
    author_name: str
    author_title: str | None
    reviewer_name: str | None
    reviewer_title: str | None
    en: TranslationOut
    ur: TranslationOut | None
    # Every picture the post uses, so the website can copy them to its own address.
    images: list[ImageRef]


class BlogFeed(BaseModel):
    categories: list[CategoryOut]
    posts: list[PublicPost]


class TranslateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source: TranslationIn
