"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bold,
  Check,
  CircleAlert,
  ExternalLink,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Languages,
  Link2,
  List,
  ListOrdered,
  Plus,
  Quote,
  Table,
  Trash2,
  X,
} from "lucide-react";
import { adminButton, adminInput, Card, errorMessage, FormError, FormField, formatDateTime } from "@/components/admin/ui";
import { BackLink, RecordSkeleton, Tabs } from "@/components/admin/records";
import { site } from "@/config/site";
import { blogPostPath } from "@/content/blog";
import { cn } from "@/lib/cn";
import { IMAGE_ACCEPT } from "@/lib/upload";
import { countWords, readingMinutes, renderMarkdown, slugify } from "@/lib/blog/markdown";
import type { Faq, Translation } from "@/lib/blog/types";
import {
  useBlogStatus,
  useCategories,
  useDeletePost,
  usePost,
  useSavePost,
  useTranslate,
  type PostDetail,
  type PostInput,
  type PostStatus,
  type SiteUpdate,
} from "./api";
import { CategoriesDialog, EDITOR_PATH, PostStatusBadge, SiteUpdateNote } from "./BlogPostsPage";
import { uploadBlogImage } from "./images";
import { searchDescription, searchTitle, seoChecks } from "./seo";

const LIST_PATH = "/admin/blog/";

type Lang = "en" | "ur";

type FormState = {
  slug: string;
  status: PostStatus;
  /** Lahore wall-clock time as "YYYY-MM-DDTHH:mm", or empty. */
  publishAt: string;
  categoryId: string;
  tags: string[];
  coverId: string | null;
  focusKeyword: string;
  authorName: string;
  authorTitle: string;
  reviewerName: string;
  reviewerTitle: string;
  en: Translation;
  ur: Translation | null;
  markUpdated: boolean;
};

const emptyTranslation = (): Translation => ({
  title: "",
  excerpt: "",
  body: "",
  meta_title: null,
  meta_description: null,
  cover_alt: null,
  faqs: [],
});

// Pakistan has no daylight saving, so Lahore time is always UTC+05:00.
const LAHORE_OFFSET = "+05:00";
const lahoreParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function toLahoreInput(iso: string | null) {
  if (!iso) return "";
  const parts = Object.fromEntries(lahoreParts.formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function fromLahoreInput(value: string) {
  return value ? `${value}:00${LAHORE_OFFSET}` : null;
}

function fromPost(post: PostDetail | undefined): FormState {
  return {
    slug: post?.slug ?? "",
    status: post?.status ?? "DRAFT",
    publishAt: toLahoreInput(post?.publish_at ?? null),
    categoryId: post?.category_id ?? "",
    tags: post?.tags ?? [],
    coverId: post?.cover_image_id ?? null,
    focusKeyword: post?.focus_keyword ?? "",
    authorName: post?.author_name ?? site.name,
    authorTitle: post?.author_title ?? "",
    reviewerName: post?.reviewer_name ?? "",
    reviewerTitle: post?.reviewer_title ?? "",
    en: post?.en ?? emptyTranslation(),
    ur: post?.ur ?? null,
    markUpdated: false,
  };
}

const blank = (value: string | null | undefined) => !value?.trim();
const orNull = (value: string | null | undefined) => (blank(value) ? null : value!.trim());

function cleanTranslation(t: Translation): Translation {
  return {
    title: t.title.trim(),
    excerpt: t.excerpt.trim(),
    body: t.body.trim(),
    meta_title: orNull(t.meta_title),
    meta_description: orNull(t.meta_description),
    cover_alt: orNull(t.cover_alt),
    faqs: t.faqs
      .map((faq) => ({ question: faq.question.trim(), answer: faq.answer.trim() }))
      .filter((faq) => faq.question || faq.answer),
  };
}

function isEmptyTranslation(t: Translation) {
  return blank(t.title) && blank(t.excerpt) && blank(t.body) && t.faqs.length === 0;
}

/** The API checks the same rules; checking here names the language and field in plain words. */
function problems(form: FormState): string[] {
  const out: string[] = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug)) out.push("The URL may only use small letters, numbers and single dashes.");
  if (form.authorName.trim().length < 2) out.push("Write the author's name.");
  const check = (t: Translation, label: string) => {
    if (t.title.trim().length < 3) out.push(`${label}: write a title.`);
    if (t.excerpt.trim().length < 10) out.push(`${label}: write a short summary (at least 10 characters).`);
    if (!t.body.trim()) out.push(`${label}: the article is empty.`);
    t.faqs.forEach((faq, index) => {
      if ((faq.question.trim() || faq.answer.trim()) && (faq.question.trim().length < 3 || faq.answer.trim().length < 3))
        out.push(`${label}: question ${index + 1} needs both a question and an answer.`);
    });
  };
  check(form.en, "English");
  if (form.ur && !isEmptyTranslation(form.ur)) check(form.ur, "Urdu");
  return out;
}

function toInput(form: FormState): PostInput {
  return {
    slug: form.slug,
    status: form.status,
    publish_at: form.status === "PUBLISHED" ? fromLahoreInput(form.publishAt) : null,
    category_id: form.categoryId || null,
    tags: form.tags,
    cover_image_id: form.coverId,
    focus_keyword: orNull(form.focusKeyword),
    author_name: form.authorName.trim(),
    author_title: orNull(form.authorTitle),
    reviewer_name: orNull(form.reviewerName),
    reviewer_title: orNull(form.reviewerTitle),
    en: cleanTranslation(form.en),
    ur: form.ur && !isEmptyTranslation(form.ur) ? cleanTranslation(form.ur) : null,
    mark_updated: form.markUpdated,
  };
}

/** Pictures in the editor's preview come straight from the API; the website uses its own copies. */
const previewImage = (fileId: string) => `${site.apiUrl}/api/v1/blog/images/${fileId}`;

export function BlogEditorPage() {
  const id = useSearchParams().get("id");
  const post = usePost(id);
  if (id && post.isPending) return <RecordSkeleton />;
  if (id && post.isError)
    return (
      <div className="space-y-4">
        <BackLink href={LIST_PATH} label="All articles" />
        <FormError message={errorMessage(post.error, "This article couldn't be loaded.")} />
      </div>
    );
  // A new key starts a fresh form when moving from one article to another.
  return <Editor key={id ?? "new"} id={id} post={post.data} />;
}

function Editor({ id, post }: { id: string | null; post: PostDetail | undefined }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => fromPost(post));
  const [lang, setLang] = useState<Lang>("en");
  const [dirty, setDirty] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [coverUrl, setCoverUrl] = useState<string | null>(post?.cover_image_url ?? null);
  const [localError, setLocalError] = useState<string[]>([]);
  const [siteUpdate, setSiteUpdate] = useState<SiteUpdate | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const save = useSavePost();
  const remove = useDeletePost();
  const status = useBlogStatus();
  const formId = useId();

  // Warn before leaving with unsaved work; a lost 1,000-word article is painful.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (patch: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
    setSiteUpdate(null);
  };

  const updateTranslation = (which: Lang, patch: Partial<Translation>) => {
    setForm((prev) => {
      const current = (which === "en" ? prev.en : prev.ur) ?? emptyTranslation();
      const next = { ...current, ...patch };
      const slug =
        which === "en" && patch.title !== undefined && !slugTouched ? slugify(patch.title).slice(0, 80).replace(/-+$/, "") : prev.slug;
      return which === "en" ? { ...prev, en: next, slug } : { ...prev, ur: next };
    });
    setDirty(true);
    setSiteUpdate(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = problems(form);
    setLocalError(found);
    if (found.length) return;
    save.mutate(
      { id, body: toInput(form) },
      {
        onSuccess: (saved) => {
          setDirty(false);
          setSiteUpdate(saved.site_update);
          setForm((prev) => ({ ...prev, markUpdated: false, publishAt: toLahoreInput(saved.post.publish_at) }));
          setCoverUrl(saved.post.cover_image_url);
          if (!id) router.replace(`${EDITOR_PATH}?id=${saved.post.id}`);
        },
      },
    );
  };

  const deletePost = () => {
    if (!id) return;
    if (!window.confirm("Delete this article for good? It is removed from the website too. To hide it but keep it, choose Archived instead."))
      return;
    remove.mutate(id, {
      onSuccess: () => {
        setDirty(false);
        router.push(LIST_PATH);
      },
    });
  };

  const current = lang === "en" ? form.en : form.ur;
  const checks = useMemo(
    () =>
      seoChecks({
        t: form.en,
        slug: form.slug,
        keyword: form.focusKeyword,
        hasCover: Boolean(form.coverId),
        hasReviewer: !blank(form.reviewerName),
      }),
    [form.en, form.slug, form.focusKeyword, form.coverId, form.reviewerName],
  );
  const passed = checks.filter((check) => check.ok).length;
  const live = post?.live && !dirty;
  const saveLabel = form.status === "PUBLISHED" ? (post?.status === "PUBLISHED" ? "Save and update website" : "Publish") : "Save";

  return (
    <form id={formId} onSubmit={submit} noValidate>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <BackLink href={LIST_PATH} label="All articles" />
          <h1 className="truncate text-2xl font-semibold tracking-tight text-stone-900">{form.en.title.trim() || "New article"}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-stone-500">
            {post ? <PostStatusBadge status={post.status} live={post.live} /> : null}
            {post ? <span>Last saved {formatDateTime(post.updated_at)}</span> : <span>Not saved yet</span>}
            {dirty ? <span className="font-medium text-amber-700">· Unsaved changes</span> : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {live && post ? (
            <a href={`${site.url}${blogPostPath(post.slug)}`} target="_blank" rel="noopener noreferrer" className={adminButton("secondary")}>
              <ExternalLink className="size-4" aria-hidden="true" />
              View on website
            </a>
          ) : null}
          <button type="submit" disabled={save.isPending} className={adminButton("primary")}>
            {save.isPending ? "Saving…" : saveLabel}
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <SiteUpdateNote update={siteUpdate} />
        {localError.length ? (
          <div role="alert" className="flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-100">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <ul className="list-disc space-y-0.5 ps-4">
              {localError.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <FormError message={save.isError ? errorMessage(save.error) : remove.isError ? errorMessage(remove.error) : null} />
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Card>
            <div className="px-5 pt-2">
              <Tabs
                label="Language"
                value={lang}
                onChange={setLang}
                tabs={[
                  { value: "en", label: "English" },
                  { value: "ur", label: form.ur ? "اردو Urdu" : "اردو Urdu (not added)" },
                ]}
              />
            </div>
            <div className="p-5">
              {current ? (
                <TranslationFields
                  lang={lang}
                  t={current}
                  onChange={(patch) => updateTranslation(lang, patch)}
                  slug={form.slug}
                  english={form.en}
                  translationOn={status.data?.translation ?? false}
                  onRemove={
                    lang === "ur"
                      ? () => {
                          if (window.confirm("Remove the Urdu version of this article?")) update({ ur: null });
                        }
                      : undefined
                  }
                />
              ) : (
                <AddUrdu
                  english={form.en}
                  translationOn={status.data?.translation ?? false}
                  onAdd={(t) => update({ ur: t })}
                />
              )}
            </div>
          </Card>
        </div>

        <aside className="space-y-4">
          <SidePanel title="Publishing">
            <FormField id={`${formId}-status`} label="Status">
              <select
                id={`${formId}-status`}
                value={form.status}
                onChange={(e) => update({ status: e.target.value as PostStatus })}
                className={adminInput}
              >
                <option value="DRAFT">Draft (only staff can see it)</option>
                <option value="PUBLISHED">Published</option>
                <option value="ARCHIVED">Archived (hidden from the website)</option>
              </select>
            </FormField>
            {form.status === "PUBLISHED" ? (
              <FormField
                id={`${formId}-when`}
                label="Publish date (Pakistan time)"
                hint="Leave empty to publish now. A future date schedules it; it goes live with the next daily update at 5 am."
              >
                <div className="flex gap-2">
                  <input
                    id={`${formId}-when`}
                    type="datetime-local"
                    value={form.publishAt}
                    onChange={(e) => update({ publishAt: e.target.value })}
                    className={adminInput}
                  />
                  {form.publishAt ? (
                    <button type="button" aria-label="Clear date" onClick={() => update({ publishAt: "" })} className={adminButton("ghost", "w-9 shrink-0 px-0")}>
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </FormField>
            ) : null}
            {post?.status === "PUBLISHED" ? (
              <label className="flex items-start gap-2 text-sm text-stone-700">
                <input
                  type="checkbox"
                  checked={form.markUpdated}
                  onChange={(e) => update({ markUpdated: e.target.checked })}
                  className="mt-0.5 size-4 rounded border-stone-300 text-brand-700 focus:ring-brand-600"
                />
                <span>
                  Show as “Updated today”
                  <span className="block text-xs text-stone-500">Tick only when the advice really changed, not for typo fixes.</span>
                </span>
              </label>
            ) : null}
            <FormField id={`${formId}-slug`} label="URL" hint={`${site.url}/blog/${form.slug || "…"}/`}>
              <input
                id={`${formId}-slug`}
                dir="ltr"
                maxLength={120}
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  update({ slug: e.target.value.toLowerCase().replace(/\s+/g, "-") });
                }}
                className={adminInput}
              />
            </FormField>
            {post?.status === "PUBLISHED" && form.slug !== post.slug ? (
              <p className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 ring-1 ring-amber-200">
                Changing the URL of a published article breaks links people already shared and loses its Google ranking.
              </p>
            ) : null}
          </SidePanel>

          <SidePanel title="Cover picture">
            <CoverPicker
              url={coverUrl}
              onChange={(fileId, url) => {
                update({ coverId: fileId });
                setCoverUrl(url);
              }}
            />
            <p className="text-xs text-stone-500">Shown at the top of the article and when it is shared on WhatsApp or Facebook. Wide pictures (1200 × 630) work best.</p>
          </SidePanel>

          <SidePanel title="Category and tags">
            <CategorySelect id={`${formId}-cat`} value={form.categoryId} onChange={(categoryId) => update({ categoryId })} onManage={() => setCategoriesOpen(true)} />
            <TagInput id={`${formId}-tags`} tags={form.tags} onChange={(tags) => update({ tags })} />
          </SidePanel>

          <SidePanel title="Written and reviewed by">
            <FormField id={`${formId}-author`} label="Author">
              <input id={`${formId}-author`} maxLength={80} value={form.authorName} onChange={(e) => update({ authorName: e.target.value })} className={adminInput} />
            </FormField>
            <FormField id={`${formId}-author-title`} label="Author's role" hint="e.g. “Physiotherapist, DPT”">
              <input id={`${formId}-author-title`} maxLength={120} value={form.authorTitle} onChange={(e) => update({ authorTitle: e.target.value })} className={adminInput} />
            </FormField>
            <FormField id={`${formId}-reviewer`} label="Medically reviewed by" hint="A qualified physiotherapist who checked the advice. Leave empty if nobody did.">
              <input id={`${formId}-reviewer`} maxLength={80} value={form.reviewerName} onChange={(e) => update({ reviewerName: e.target.value })} className={adminInput} />
            </FormField>
            {!blank(form.reviewerName) ? (
              <FormField id={`${formId}-reviewer-title`} label="Reviewer's qualification" hint="e.g. “DPT, MS Neuro”">
                <input id={`${formId}-reviewer-title`} maxLength={120} value={form.reviewerTitle} onChange={(e) => update({ reviewerTitle: e.target.value })} className={adminInput} />
              </FormField>
            ) : null}
          </SidePanel>

          <SidePanel title={`SEO checklist · ${passed}/${checks.length}`}>
            <FormField id={`${formId}-kw`} label="Focus keyword" hint="The main search this article should appear for (English).">
              <input id={`${formId}-kw`} maxLength={80} value={form.focusKeyword} onChange={(e) => update({ focusKeyword: e.target.value })} className={adminInput} />
            </FormField>
            <ul className="space-y-2">
              {checks.map((check) => (
                <li key={check.id} className="flex gap-2 text-sm">
                  {check.ok ? (
                    <Check className="mt-0.5 size-4 shrink-0 text-brand-700" aria-label="Done" />
                  ) : (
                    <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-label="To do" />
                  )}
                  <span>
                    <span className={check.ok ? "text-stone-700" : "font-medium text-stone-900"}>{check.label}</span>
                    {!check.ok ? <span className="block text-xs text-stone-500">{check.tip}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </SidePanel>

          {id ? (
            <button type="button" onClick={deletePost} disabled={remove.isPending} className={adminButton("ghost", "w-full text-red-700 hover:bg-red-50")}>
              <Trash2 className="size-4" aria-hidden="true" />
              Delete article
            </button>
          ) : null}
        </aside>
      </div>

      {categoriesOpen ? <CategoriesDialog onClose={() => setCategoriesOpen(false)} /> : null}
    </form>
  );
}

function SidePanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="border-b border-stone-200 px-4 py-3 text-sm font-semibold text-stone-900">{title}</h2>
      <div className="space-y-4 p-4">{children}</div>
    </Card>
  );
}

function AddUrdu({ english, translationOn, onAdd }: { english: Translation; translationOn: boolean; onAdd: (t: Translation) => void }) {
  const translate = useTranslate();
  const ready = !blank(english.title) && !blank(english.excerpt) && !blank(english.body);
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-brand-50 text-brand-700">
        <Languages className="size-5" aria-hidden="true" />
      </span>
      <p className="mt-4 font-medium text-stone-900">Add an Urdu version</p>
      <p className="mt-1 max-w-md text-sm text-stone-500">
        Many families search in Urdu. The Urdu article gets its own page at /ur/blog/ and Google shows each reader the right one.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {translationOn ? (
          <button
            type="button"
            disabled={!ready || translate.isPending}
            onClick={() => translate.mutate(cleanTranslation(english), { onSuccess: onAdd })}
            className={adminButton("primary")}
          >
            <Languages className="size-4" aria-hidden="true" />
            {translate.isPending ? "Translating… (about a minute)" : "Translate from English"}
          </button>
        ) : null}
        <button type="button" onClick={() => onAdd(emptyTranslation())} className={adminButton("secondary")}>
          <Plus className="size-4" aria-hidden="true" />
          Write it myself
        </button>
      </div>
      {translationOn && !ready ? <p className="mt-3 text-xs text-stone-500">Finish the English title, summary and article first.</p> : null}
      <div className="mt-3 w-full max-w-md">
        <FormError message={translate.isError ? errorMessage(translate.error) : null} />
      </div>
    </div>
  );
}

function TranslationFields({
  lang,
  t,
  onChange,
  slug,
  english,
  translationOn,
  onRemove,
}: {
  lang: Lang;
  t: Translation;
  onChange: (patch: Partial<Translation>) => void;
  slug: string;
  english: Translation;
  translationOn: boolean;
  onRemove?: () => void;
}) {
  const id = useId();
  const translate = useTranslate();
  const urdu = lang === "ur";
  const textProps = urdu ? { lang: "ur", dir: "rtl" as const } : {};
  const urduFont = urdu ? "font-urdu" : undefined;
  const title = searchTitle(t);
  const description = searchDescription(t);

  return (
    <div className="space-y-5">
      {urdu ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 p-3 text-sm text-stone-600 ring-1 ring-stone-200">
          <span>Check medical words and numbers after translating; the translation is a first draft.</span>
          <div className="flex gap-2">
            {translationOn ? (
              <button
                type="button"
                disabled={translate.isPending}
                onClick={() => {
                  if (!window.confirm("Replace this Urdu version with a fresh translation of the English article?")) return;
                  translate.mutate(cleanTranslation(english), { onSuccess: (translated) => onChange(translated) });
                }}
                className={adminButton("secondary", "h-8")}
              >
                <Languages className="size-4" aria-hidden="true" />
                {translate.isPending ? "Translating…" : "Translate again"}
              </button>
            ) : null}
            {onRemove ? (
              <button type="button" onClick={onRemove} className={adminButton("ghost", "h-8 text-red-700 hover:bg-red-50")}>
                Remove Urdu
              </button>
            ) : null}
          </div>
          <div className="w-full">
            <FormError message={translate.isError ? errorMessage(translate.error) : null} />
          </div>
        </div>
      ) : null}

      <FormField id={`${id}-title`} label="Title" hint={`${t.title.length}/160`}>
        <input
          id={`${id}-title`}
          {...textProps}
          maxLength={160}
          value={t.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder={urdu ? "" : "e.g. 7 Simple Exercises for Lower Back Pain You Can Do at Home"}
          className={cn(adminInput, "h-11 text-base font-medium", urduFont)}
        />
      </FormField>

      <FormField id={`${id}-excerpt`} label="Summary" hint="Two sentences shown on the blog page and under the title. Also used for Google if the search description is empty.">
        <textarea
          id={`${id}-excerpt`}
          {...textProps}
          rows={2}
          maxLength={320}
          value={t.excerpt}
          onChange={(e) => onChange({ excerpt: e.target.value })}
          className={cn(adminInput, "h-auto py-2", urduFont)}
        />
      </FormField>

      <MarkdownEditor id={`${id}-body`} lang={lang} value={t.body} onChange={(body) => onChange({ body })} />

      <FaqEditor lang={lang} faqs={t.faqs} onChange={(faqs) => onChange({ faqs })} />

      <fieldset className="space-y-4 rounded-lg p-4 ring-1 ring-stone-200">
        <legend className="px-1 text-sm font-semibold text-stone-900">Google and sharing</legend>
        <div className="rounded-lg bg-white p-3 ring-1 ring-stone-100" aria-label="Google preview" {...textProps}>
          <p className="truncate text-xs text-stone-500" dir="ltr">
            {site.url.replace(/^https?:\/\//, "")} › {urdu ? "ur › " : ""}blog › {slug || "…"}
          </p>
          <p className={cn("mt-0.5 line-clamp-1 text-lg text-[#1a0dab]", urduFont)}>{title || "Title"}</p>
          <p className={cn("line-clamp-2 text-sm text-stone-600", urduFont)}>{description || "Description"}</p>
        </div>
        <FormField id={`${id}-meta-title`} label={`Search title (${title.length}/65)`} hint="Optional. Leave empty to use the title plus the brand name.">
          <input
            id={`${id}-meta-title`}
            {...textProps}
            maxLength={160}
            value={t.meta_title ?? ""}
            onChange={(e) => onChange({ meta_title: e.target.value })}
            className={cn(adminInput, urduFont)}
          />
        </FormField>
        <FormField id={`${id}-meta-desc`} label={`Search description (${description.length}/160)`} hint="Optional. Leave empty to use the summary.">
          <textarea
            id={`${id}-meta-desc`}
            {...textProps}
            rows={2}
            maxLength={320}
            value={t.meta_description ?? ""}
            onChange={(e) => onChange({ meta_description: e.target.value })}
            className={cn(adminInput, "h-auto py-2", urduFont)}
          />
        </FormField>
        <FormField id={`${id}-alt`} label="Cover picture description" hint="What the cover shows, for blind readers and Google, e.g. “Physiotherapist helping an elderly man stand up at home”.">
          <input
            id={`${id}-alt`}
            {...textProps}
            maxLength={200}
            value={t.cover_alt ?? ""}
            onChange={(e) => onChange({ cover_alt: e.target.value })}
            className={cn(adminInput, urduFont)}
          />
        </FormField>
      </fieldset>
    </div>
  );
}

type Tool = { label: string; icon: typeof Bold; run: (text: string) => { before: string; inner: string; after: string; block?: boolean } };

const TOOLS: Tool[] = [
  { label: "Heading", icon: Heading2, run: (s) => ({ before: "## ", inner: s || "Heading", after: "", block: true }) },
  { label: "Subheading", icon: Heading3, run: (s) => ({ before: "### ", inner: s || "Subheading", after: "", block: true }) },
  { label: "Bold", icon: Bold, run: (s) => ({ before: "**", inner: s || "bold text", after: "**" }) },
  { label: "Italic", icon: Italic, run: (s) => ({ before: "_", inner: s || "italic text", after: "_" }) },
  {
    label: "Bulleted list",
    icon: List,
    run: (s) => ({ before: "", inner: (s || "First point\nSecond point").split("\n").map((line) => `- ${line}`).join("\n"), after: "", block: true }),
  },
  {
    label: "Numbered list",
    icon: ListOrdered,
    run: (s) => ({ before: "", inner: (s || "First step\nSecond step").split("\n").map((line, i) => `${i + 1}. ${line}`).join("\n"), after: "", block: true }),
  },
  { label: "Quote or tip", icon: Quote, run: (s) => ({ before: "> ", inner: s || "A tip for the reader", after: "", block: true }) },
  { label: "Link", icon: Link2, run: (s) => ({ before: "[", inner: s || "link text", after: "](/services/)" }) },
  {
    label: "Table",
    icon: Table,
    run: () => ({ before: "", inner: "| Exercise | How many | How often |\n| --- | --- | --- |\n| Knee to chest | 10 | Twice a day |", after: "", block: true }),
  },
];

function MarkdownEditor({ id, lang, value, onChange }: { id: string; lang: Lang; value: string; onChange: (value: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<"write" | "preview">("write");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const urdu = lang === "ur";
  const words = countWords(value);
  const preview = useMemo(
    () => (view === "preview" ? renderMarkdown(value, { image: previewImage, siteUrl: site.url }).html : ""),
    [view, value],
  );

  const insert = (make: (selected: string) => { before: string; inner: string; after: string; block?: boolean }) => {
    const area = ref.current;
    const start = area?.selectionStart ?? value.length;
    const end = area?.selectionEnd ?? value.length;
    const { before, inner, after, block } = make(value.slice(start, end));
    // Blocks such as headings and lists need a blank line around them to be read as blocks.
    const lead = block && start > 0 ? (value.slice(0, start).endsWith("\n\n") ? "" : value.slice(0, start).endsWith("\n") ? "\n" : "\n\n") : "";
    const tail = block ? "\n\n" : "";
    const next = `${value.slice(0, start)}${lead}${before}${inner}${after}${tail}${value.slice(end)}`;
    onChange(next);
    const selectFrom = start + lead.length + before.length;
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(selectFrom, selectFrom + inner.length);
    });
  };

  const uploadImage = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const fileId = await uploadBlogImage(file);
      const alt = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
      insert(() => ({ before: `![${alt}](blog-image:${fileId} "`, inner: "Caption (optional, or delete the quotes)", after: '")', block: true }));
    } catch (error) {
      setUploadError(errorMessage(error, "The picture couldn't be uploaded."));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-stone-700">
          Article
        </label>
        <span className="text-xs text-stone-500 tabular-nums">
          {words} words · {readingMinutes(words)} min read
        </span>
      </div>
      <div className="rounded-lg ring-1 ring-stone-300 focus-within:ring-2 focus-within:ring-brand-600">
        <div className="flex flex-wrap items-center gap-0.5 border-b border-stone-200 bg-stone-50 p-1">
          <div role="tablist" aria-label="Editor view" className="me-2 inline-flex rounded-md bg-stone-200/60 p-0.5">
            {(["write", "preview"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={view === mode}
                onClick={() => setView(mode)}
                className={cn(
                  "h-7 rounded px-2.5 text-xs font-medium capitalize transition",
                  view === mode ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900",
                )}
              >
                {mode}
              </button>
            ))}
          </div>
          {TOOLS.map((tool) => (
            <button
              key={tool.label}
              type="button"
              title={tool.label}
              aria-label={tool.label}
              disabled={view !== "write"}
              onClick={() => insert(tool.run)}
              className={adminButton("ghost", "h-8 w-8 px-0")}
            >
              <tool.icon className="size-4" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            title="Add a picture"
            aria-label="Add a picture"
            disabled={view !== "write" || uploading}
            onClick={() => fileRef.current?.click()}
            className={adminButton("ghost", "h-8 px-2")}
          >
            <ImagePlus className="size-4" aria-hidden="true" />
            <span className="text-xs">{uploading ? "Uploading…" : "Picture"}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept={IMAGE_ACCEPT}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void uploadImage(file);
            }}
          />
        </div>
        {view === "write" ? (
          <textarea
            ref={ref}
            id={id}
            lang={urdu ? "ur" : undefined}
            dir={urdu ? "rtl" : undefined}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={24}
            spellCheck
            placeholder={"Start with a short paragraph that answers the reader's question.\n\n## First section\n\nText…"}
            className={cn(
              "block min-h-[28rem] w-full resize-y rounded-b-lg border-0 bg-white px-4 py-3 font-mono text-sm leading-relaxed text-stone-900 focus:ring-0 focus:outline-none",
              urdu && "font-urdu text-base",
            )}
          />
        ) : (
          <div
            lang={urdu ? "ur" : "en"}
            dir={urdu ? "rtl" : "ltr"}
            className={cn("article min-h-[28rem] max-w-none px-5 py-4", urdu && "font-urdu")}
            // renderMarkdown escapes any raw HTML and cleans links, so this is safe to insert.
            dangerouslySetInnerHTML={{ __html: preview || "<p>Nothing written yet.</p>" }}
          />
        )}
      </div>
      <p className="mt-1 text-xs text-stone-500">
        Formatting: ## heading, **bold**, - list, [link text](/services/). Raw HTML is not allowed.
      </p>
      <FormError message={uploadError} />
    </div>
  );
}

function FaqEditor({ lang, faqs, onChange }: { lang: Lang; faqs: Faq[]; onChange: (faqs: Faq[]) => void }) {
  const id = useId();
  const urdu = lang === "ur";
  const textProps = urdu ? { lang: "ur", dir: "rtl" as const } : {};
  const set = (index: number, patch: Partial<Faq>) => onChange(faqs.map((faq, i) => (i === index ? { ...faq, ...patch } : faq)));

  return (
    <fieldset className="space-y-3 rounded-lg p-4 ring-1 ring-stone-200">
      <legend className="px-1 text-sm font-semibold text-stone-900">Questions and answers</legend>
      <p className="text-xs text-stone-500">Shown at the end of the article. Google may show them under your result. Use questions patients really ask.</p>
      {faqs.map((faq, index) => (
        <div key={index} className="space-y-2 rounded-lg bg-stone-50 p-3 ring-1 ring-stone-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">Question {index + 1}</span>
            <button
              type="button"
              aria-label={`Remove question ${index + 1}`}
              onClick={() => onChange(faqs.filter((_, i) => i !== index))}
              className={adminButton("ghost", "h-7 w-7 px-0 text-stone-500")}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <input
            id={`${id}-q${index}`}
            aria-label={`Question ${index + 1}`}
            {...textProps}
            maxLength={300}
            value={faq.question}
            onChange={(e) => set(index, { question: e.target.value })}
            placeholder={urdu ? "" : "e.g. How many sessions will I need?"}
            className={cn(adminInput, urdu && "font-urdu")}
          />
          <textarea
            aria-label={`Answer ${index + 1}`}
            {...textProps}
            rows={3}
            maxLength={3000}
            value={faq.answer}
            onChange={(e) => set(index, { answer: e.target.value })}
            className={cn(adminInput, "h-auto py-2", urdu && "font-urdu")}
          />
        </div>
      ))}
      {faqs.length < 20 ? (
        <button type="button" onClick={() => onChange([...faqs, { question: "", answer: "" }])} className={adminButton("secondary", "h-8")}>
          <Plus className="size-4" aria-hidden="true" />
          Add a question
        </button>
      ) : null}
    </fieldset>
  );
}

function CoverPicker({ url, onChange }: { url: string | null; onChange: (fileId: string | null, url: string | null) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const fileId = await uploadBlogImage(file);
      onChange(fileId, previewImage(fileId));
    } catch (err) {
      setError(errorMessage(err, "The picture couldn't be uploaded."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a private preview, not a page image
        <img src={url} alt="" className="aspect-[1.91/1] w-full rounded-lg object-cover ring-1 ring-stone-200" />
      ) : (
        <div className="grid aspect-[1.91/1] w-full place-items-center rounded-lg bg-stone-100 text-sm text-stone-500 ring-1 ring-stone-200">
          No cover yet
        </div>
      )}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className={adminButton("secondary", "flex-1")}>
          <ImagePlus className="size-4" aria-hidden="true" />
          {busy ? "Uploading…" : url ? "Change" : "Upload"}
        </button>
        {url ? (
          <button type="button" onClick={() => onChange(null, null)} className={adminButton("ghost", "text-red-700 hover:bg-red-50")}>
            Remove
          </button>
        ) : null}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void pick(file);
        }}
      />
      <FormError message={error} />
    </div>
  );
}

function CategorySelect({ id, value, onChange, onManage }: { id: string; value: string; onChange: (value: string) => void; onManage: () => void }) {
  const categories = useCategories();
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-stone-700">
          Category
        </label>
        <button type="button" onClick={onManage} className="text-xs font-medium text-brand-800 hover:underline">
          Manage
        </button>
      </div>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={adminInput}>
        <option value="">No category</option>
        {(categories.data ?? []).map((category) => (
          <option key={category.id} value={category.id}>
            {category.name_en}
          </option>
        ))}
      </select>
    </div>
  );
}

function TagInput({ id, tags, onChange }: { id: string; tags: string[]; onChange: (tags: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const add = (value = draft) => {
    const tag = value.trim().replace(/,$/, "").slice(0, 40);
    setDraft("");
    if (!tag || tags.length >= 12 || tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return;
    onChange([...tags, tag]);
  };
  return (
    <FormField id={id} label="Tags" hint="Press Enter after each tag, e.g. “knee pain”, “elderly care”. Up to 12.">
      {tags.length ? (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li key={tag} className="inline-flex items-center gap-1 rounded-full bg-stone-100 py-0.5 ps-2.5 pe-1 text-xs text-stone-700">
              {tag}
              <button type="button" aria-label={`Remove tag ${tag}`} onClick={() => onChange(tags.filter((t) => t !== tag))} className="rounded-full p-0.5 hover:bg-stone-200">
                <X className="size-3" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        id={id}
        value={draft}
        maxLength={41}
        disabled={tags.length >= 12}
        onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          }
        }}
        onBlur={() => add()}
        className={adminInput}
      />
    </FormField>
  );
}
