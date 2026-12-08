"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarClock, Check, CircleDot, ExternalLink, FolderTree, Languages, Pencil, Plus, RefreshCw, Search, Trash2, TriangleAlert } from "lucide-react";
import {
  adminButton,
  adminInput,
  Badge,
  Card,
  EmptyState,
  errorMessage,
  ErrorState,
  formatDateTime,
  FormError,
  FormField,
  Modal,
  PageHeader,
  Pagination,
  TableSkeleton,
} from "@/components/admin/ui";
import { clickableRow, OpenButton, useRowOpen } from "@/components/admin/records";
import { site } from "@/config/site";
import { blogPostPath } from "@/content/blog";
import { cn } from "@/lib/cn";
import { slugify } from "@/lib/blog/markdown";
import {
  siteUpdateMessage,
  useBlogStatus,
  useCategories,
  useDeleteCategory,
  usePosts,
  useRebuildSite,
  useSaveCategory,
  type AdminCategory,
  type PostRow,
  type PostStatus,
  type SiteUpdate,
} from "./api";

export const EDITOR_PATH = "/admin/blog/edit/";

const FILTERS: { value: PostStatus | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "DRAFT", label: "Drafts" },
  { value: "PUBLISHED", label: "Published" },
  { value: "ARCHIVED", label: "Archived" },
];

export function PostStatusBadge({ status, live }: { status: PostStatus; live: boolean }) {
  if (status === "PUBLISHED" && live)
    return (
      <Badge tone="good" icon={Check}>
        On website
      </Badge>
    );
  if (status === "PUBLISHED")
    return (
      <Badge tone="attention" icon={CalendarClock}>
        Scheduled
      </Badge>
    );
  if (status === "DRAFT")
    return (
      <Badge icon={CircleDot}>
        Draft
      </Badge>
    );
  return <Badge>Archived</Badge>;
}

export function SiteUpdateNote({ update }: { update: SiteUpdate | null }) {
  if (!update) return null;
  const { tone, text } = siteUpdateMessage(update);
  return (
    <p
      role="status"
      className={cn(
        "rounded-lg p-3 text-sm ring-1",
        tone === "good" && "bg-brand-50 text-brand-900 ring-brand-100",
        tone === "attention" && "bg-amber-50 text-amber-900 ring-amber-200",
        tone === "neutral" && "bg-stone-50 text-stone-700 ring-stone-200",
      )}
    >
      {text}
    </p>
  );
}

function SetupNotice() {
  const status = useBlogStatus();
  if (!status.data || (status.data.site_rebuild && status.data.translation)) return null;
  return (
    <div className="mt-4 flex gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="space-y-1">
        {!status.data.site_rebuild ? (
          <p>
            <strong>Publishing doesn&apos;t update the website by itself yet.</strong> The developer needs to set
            SITE_DEPLOY_HOOK_URL on the API. Until then, new posts appear after the next deploy.
          </p>
        ) : null}
        {!status.data.translation ? (
          <p>
            <strong>Automatic Urdu translation is off.</strong> You can still write the Urdu version by hand. To turn it on,
            set ANTHROPIC_API_KEY on the API.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function BlogPostsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<PostStatus | undefined>(undefined);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const list = usePosts({ page, status, q: search || undefined });
  const rebuild = useRebuildSite();
  const openRow = useRowOpen();
  const items = list.data?.items ?? [];
  const editPath = (post: PostRow) => `${EDITOR_PATH}?id=${post.id}`;

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(query.trim());
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Blog"
        description="Write health articles in English and Urdu. Published articles appear on the website a few minutes after you save."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setCategoriesOpen(true)} className={adminButton("secondary")}>
              <FolderTree className="size-4" aria-hidden="true" />
              Categories
            </button>
            <button type="button" onClick={() => rebuild.mutate()} disabled={rebuild.isPending} className={adminButton("secondary")}>
              <RefreshCw className={cn("size-4", rebuild.isPending && "animate-spin")} aria-hidden="true" />
              Update website now
            </button>
            <Link href={EDITOR_PATH} className={adminButton("primary")}>
              <Plus className="size-4" aria-hidden="true" />
              New article
            </Link>
          </div>
        }
      />
      <SetupNotice />
      {rebuild.data ? (
        <div className="mt-4">
          <SiteUpdateNote update={rebuild.data} />
        </div>
      ) : null}
      <FormError message={rebuild.isError ? errorMessage(rebuild.error) : null} />

      <Card className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 p-4">
          <div role="group" aria-label="Filter by status" className="inline-flex gap-1 rounded-lg bg-stone-100 p-1">
            {FILTERS.map((filter) => (
              <button
                key={filter.label}
                type="button"
                aria-pressed={status === filter.value}
                onClick={() => {
                  setStatus(filter.value);
                  setPage(1);
                }}
                className={cn(
                  "h-7 rounded-md px-3 text-sm font-medium transition",
                  status === filter.value ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900",
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <form onSubmit={submitSearch} role="search" className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search titles"
              aria-label="Search articles"
              className={cn(adminInput, "ps-9")}
            />
          </form>
        </div>

        {list.isPending ? (
          <TableSkeleton />
        ) : list.isError ? (
          <ErrorState onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            title={search ? "No articles match your search" : "No articles yet"}
            description="Press “New article” to write your first one."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-xs font-medium text-stone-500">
                    <th scope="col" className="px-5 py-2.5 text-start font-medium">Article</th>
                    <th scope="col" className="px-5 py-2.5 text-start font-medium">Status</th>
                    <th scope="col" className="px-5 py-2.5 text-start font-medium">Languages</th>
                    <th scope="col" className="px-5 py-2.5 text-end font-medium">Last edited</th>
                    <th scope="col" className="w-px px-5 py-2.5">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {items.map((post) => (
                    <tr key={post.id} onClick={openRow(editPath(post))} className={clickableRow}>
                      <td className="max-w-md px-5 py-3 align-top">
                        <p className="truncate font-medium text-stone-900">{post.title}</p>
                        <p className="truncate text-xs text-stone-500">
                          {[post.category, `/blog/${post.slug}/`].filter(Boolean).join(" · ")}
                        </p>
                      </td>
                      <td className="px-5 py-3 align-top">
                        <PostStatusBadge status={post.status} live={post.live} />
                        {post.status === "PUBLISHED" && post.publish_at ? (
                          <p className="mt-1 text-xs text-stone-500">{formatDateTime(post.publish_at)}</p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3 align-top text-xs text-stone-600">
                        <span className="inline-flex items-center gap-1">
                          <Languages className="size-3.5" aria-hidden="true" />
                          {post.has_urdu ? "English, اردو" : "English only"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-end align-top text-xs whitespace-nowrap text-stone-500">
                        {formatDateTime(post.updated_at)}
                      </td>
                      <td className="px-5 py-3 text-end align-top whitespace-nowrap">
                        {post.live ? (
                          <a
                            href={`${site.url}${blogPostPath(post.slug)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(event) => event.stopPropagation()}
                            aria-label="View on website"
                            className={adminButton("ghost", "me-1 w-9 px-0")}
                          >
                            <ExternalLink className="size-4" aria-hidden="true" />
                          </a>
                        ) : null}
                        <OpenButton href={editPath(post)} label="Edit" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={list.data.page} pageSize={list.data.page_size} total={list.data.total} onPageChange={setPage} />
          </>
        )}
      </Card>

      {categoriesOpen ? <CategoriesDialog onClose={() => setCategoriesOpen(false)} /> : null}
    </>
  );
}

const emptyCategory = { slug: "", name_en: "", name_ur: "", description_en: "", description_ur: "", position: 0 };

export function CategoriesDialog({ onClose }: { onClose: () => void }) {
  const categories = useCategories();
  const save = useSaveCategory();
  const remove = useDeleteCategory();
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [draft, setDraft] = useState(emptyCategory);
  const [slugTouched, setSlugTouched] = useState(false);
  const id = useId();

  const startEdit = (category: AdminCategory | null) => {
    setEditing(category);
    setSlugTouched(category !== null);
    setDraft(
      category
        ? {
            slug: category.slug,
            name_en: category.name_en,
            name_ur: category.name_ur ?? "",
            description_en: category.description_en ?? "",
            description_ur: category.description_ur ?? "",
            position: category.position,
          }
        : emptyCategory,
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      {
        id: editing?.id ?? null,
        body: {
          slug: draft.slug.trim(),
          name_en: draft.name_en.trim(),
          name_ur: draft.name_ur.trim() || null,
          description_en: draft.description_en.trim() || null,
          description_ur: draft.description_ur.trim() || null,
          position: Number(draft.position) || 0,
        },
      },
      { onSuccess: () => startEdit(null) },
    );
  };

  return (
    <Modal title="Blog categories" onClose={onClose} side>
      <p className="text-sm text-stone-500">
        Categories group articles, e.g. “Back and neck pain” or “Stroke recovery”. Each category with articles gets its own page
        on the website.
      </p>
      <ul className="mt-4 divide-y divide-stone-100 rounded-lg ring-1 ring-stone-200">
        {(categories.data ?? []).map((category) => (
          <li key={category.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium text-stone-900">
                {category.name_en}
                {category.name_ur ? <span className="ms-2 font-urdu text-stone-500" lang="ur">{category.name_ur}</span> : null}
              </p>
              <p className="text-xs text-stone-500">
                /blog/category/{category.slug}/ · {category.post_count} {category.post_count === 1 ? "article" : "articles"}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button type="button" onClick={() => startEdit(category)} aria-label={`Edit ${category.name_en}`} className={adminButton("ghost", "w-9 px-0")}>
                <Pencil className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Delete “${category.name_en}”? Its articles stay, without a category.`)) remove.mutate(category.id);
                }}
                aria-label={`Delete ${category.name_en}`}
                className={adminButton("ghost", "w-9 px-0 text-red-700 hover:bg-red-50")}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
        {categories.data?.length === 0 ? <li className="px-3 py-4 text-sm text-stone-500">No categories yet.</li> : null}
      </ul>

      <form onSubmit={submit} className="mt-6 space-y-3 rounded-lg bg-stone-50 p-4 ring-1 ring-stone-200">
        <p className="font-medium text-stone-900">{editing ? `Edit “${editing.name_en}”` : "Add a category"}</p>
        <FormField id={`${id}-en`} label="Name (English)">
          <input
            id={`${id}-en`}
            required
            minLength={2}
            maxLength={80}
            value={draft.name_en}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, name_en: e.target.value, slug: slugTouched ? prev.slug : slugify(e.target.value) }))
            }
            className={adminInput}
          />
        </FormField>
        <FormField id={`${id}-ur`} label="Name (Urdu)">
          <input id={`${id}-ur`} lang="ur" dir="rtl" maxLength={80} value={draft.name_ur} onChange={(e) => setDraft({ ...draft, name_ur: e.target.value })} className={cn(adminInput, "font-urdu")} />
        </FormField>
        <FormField id={`${id}-slug`} label="URL" hint={`${site.url}/blog/category/${draft.slug || "…"}/`}>
          <input
            id={`${id}-slug`}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={80}
            dir="ltr"
            value={draft.slug}
            onChange={(e) => {
              setSlugTouched(true);
              setDraft({ ...draft, slug: e.target.value.toLowerCase() });
            }}
            className={adminInput}
          />
        </FormField>
        <FormField id={`${id}-desc`} label="Introduction (English)" hint="One or two sentences shown at the top of the category page.">
          <textarea id={`${id}-desc`} rows={2} maxLength={1000} value={draft.description_en} onChange={(e) => setDraft({ ...draft, description_en: e.target.value })} className={cn(adminInput, "h-auto py-2")} />
        </FormField>
        <FormField id={`${id}-desc-ur`} label="Introduction (Urdu)">
          <textarea id={`${id}-desc-ur`} rows={2} lang="ur" dir="rtl" maxLength={1000} value={draft.description_ur} onChange={(e) => setDraft({ ...draft, description_ur: e.target.value })} className={cn(adminInput, "h-auto py-2 font-urdu")} />
        </FormField>
        <FormField id={`${id}-pos`} label="Order" hint="Lower numbers come first.">
          <input id={`${id}-pos`} type="number" value={draft.position} onChange={(e) => setDraft({ ...draft, position: Number(e.target.value) })} className={cn(adminInput, "w-28")} />
        </FormField>
        <FormError message={save.isError ? errorMessage(save.error) : remove.isError ? errorMessage(remove.error) : null} />
        <div className="flex gap-2">
          <button type="submit" disabled={save.isPending} className={adminButton("primary")}>
            {editing ? "Save category" : "Add category"}
          </button>
          {editing ? (
            <button type="button" onClick={() => startEdit(null)} className={adminButton("secondary")}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
