import type { Metadata } from "next";
import type { Locale } from "@/content/types";
import { blogCopy, blogCategoryPath, blogPagePath, blogPath, blogPostPath } from "@/content/blog";
import { site } from "@/config/site";
import { pageMetadata } from "@/lib/metadata";
import { findPost, getBlogFeed, imagePath, pageCount, postsFor } from "@/lib/blog/feed";
import { categoryDescription, categoryName, translationFor } from "@/lib/blog/types";

/**
 * What the blog's route files share, so the English and Urdu routes stay the same.
 *
 * A static export can't build a dynamic route with no pages, so before the first post exists each
 * route builds one placeholder page that shows "not found" and is listed nowhere.
 */
export const PLACEHOLDER = "_";

function orPlaceholder<T extends Record<string, string>>(params: T[], key: keyof T): T[] {
  return params.length ? params : [{ [key]: PLACEHOLDER } as T];
}

export async function postParams(locale: Locale) {
  const posts = await postsFor(locale);
  return orPlaceholder(posts.map((post) => ({ slug: post.slug })), "slug");
}

export async function blogPageParams(locale: Locale) {
  const posts = await postsFor(locale);
  const pages = Array.from({ length: pageCount(posts.length) - 1 }, (_, i) => ({ n: String(i + 2) }));
  return orPlaceholder(pages, "n");
}

/** Categories with at least one post in this language. Empty categories have no page. */
export async function usedCategories(locale: Locale) {
  const [{ categories }, posts] = await Promise.all([getBlogFeed(), postsFor(locale)]);
  return categories.filter((category) => posts.some((post) => post.category === category.slug));
}

export async function categoryParams(locale: Locale) {
  const used = await usedCategories(locale);
  return orPlaceholder(used.map((category) => ({ slug: category.slug })), "slug");
}

export async function categoryPageParams(locale: Locale) {
  const posts = await postsFor(locale);
  const params: { slug: string; n: string }[] = [];
  for (const category of await usedCategories(locale)) {
    const count = posts.filter((post) => post.category === category.slug).length;
    for (let n = 2; n <= pageCount(count); n++) params.push({ slug: category.slug, n: String(n) });
  }
  return params.length ? params : [{ slug: PLACEHOLDER, n: PLACEHOLDER }];
}

export function pageNumber(value: string) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 2 ? n : null;
}

export async function findCategory(locale: Locale, slug: string) {
  return (await usedCategories(locale)).find((category) => category.slug === slug) ?? null;
}

/** A post readable in this language, or null. */
export async function findPostFor(locale: Locale, slug: string) {
  const post = await findPost(slug);
  return post && translationFor(post, locale) ? post : null;
}

export async function blogIndexMetadata(locale: Locale, page = 1): Promise<Metadata> {
  const copy = blogCopy[locale];
  return pageMetadata({
    locale,
    path: blogPagePath(page),
    title: page > 1 ? copy.pagedTitle(copy.metaTitle, page) : copy.metaTitle,
    description: copy.metaDescription,
    bilingual: page === 1,
  });
}

export async function categoryMetadata(locale: Locale, slug: string, page = 1): Promise<Metadata> {
  const category = await findCategory(locale, slug);
  if (!category) return {};
  const copy = blogCopy[locale];
  const name = categoryName(category, locale);
  const other: Locale = locale === "en" ? "ur" : "en";
  const bilingual = page === 1 && (await findCategory(other, slug)) !== null;
  const title = copy.categoryMetaTitle(name);
  return pageMetadata({
    locale,
    path: blogPagePath(page, slug),
    title: page > 1 ? copy.pagedTitle(title, page) : title,
    description: categoryDescription(category, locale)?.slice(0, 160) || copy.categoryMetaDescription(name),
    bilingual,
  });
}

export async function postMetadata(locale: Locale, slug: string): Promise<Metadata> {
  const post = await findPostFor(locale, slug);
  if (!post) return {};
  const translation = translationFor(post, locale)!;
  const { categories } = await getBlogFeed();
  const category = categories.find((item) => item.slug === post.category);
  return pageMetadata({
    locale,
    path: blogPostPath(post.slug),
    title: translation.meta_title || `${translation.title} | ${site.name}`,
    description: translation.meta_description || translation.excerpt,
    bilingual: post.ur !== null,
    image: post.cover
      ? { url: `${site.url}${imagePath(post.cover)}`, alt: translation.cover_alt || translation.title }
      : undefined,
    article: {
      publishedTime: post.published_at,
      modifiedTime: post.updated_at,
      section: category ? categoryName(category, locale) : undefined,
      tags: post.tags,
      authors: [post.author_name],
    },
  });
}

export { blogPath, blogCategoryPath };
