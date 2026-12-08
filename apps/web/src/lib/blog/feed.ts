import "server-only";
import { site } from "@/config/site";
import type { Locale } from "@/content/types";
import type { BlogFeed, BlogPost, ImageRef } from "./types";
import { translationFor } from "./types";

/**
 * Blog posts come from the API while the site is built, so every post is a plain HTML page that
 * search engines read straight away. Publishing a post rebuilds the site.
 *
 * On the live site a failed fetch stops the build, so Vercel keeps the previous version online
 * instead of publishing a site without its blog. Elsewhere the blog is simply empty.
 */

const FEED_TIMEOUT_MS = 30_000;

function apiBase() {
  return (process.env.BLOG_API_URL?.trim() || site.apiUrl).replace(/\/+$/, "");
}

let feed: Promise<BlogFeed> | null = null;

// Vercel keeps fetched data between builds. A stamp per build makes every build read the current
// posts, while the pages of one build still share a single request.
const BUILD_STAMP = Date.now().toString(36);

async function load(): Promise<BlogFeed> {
  const url = `${apiBase()}/api/v1/blog/feed?build=${BUILD_STAMP}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(FEED_TIMEOUT_MS), cache: "force-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as BlogFeed;
  } catch (error) {
    if (site.allowIndexing) {
      throw new Error(`Could not load the blog from ${url}: ${String(error)}`);
    }
    console.warn(`[blog] Building without posts: could not load ${url} (${String(error)})`);
    return { categories: [], posts: [] };
  }
}

/** Loaded once per build and shared by every page. */
export function getBlogFeed(): Promise<BlogFeed> {
  feed ??= load();
  return feed;
}

/** Posts readable in this language, newest first. Urdu lists only posts translated into Urdu. */
export async function postsFor(locale: Locale): Promise<BlogPost[]> {
  const { posts } = await getBlogFeed();
  return posts.filter((post) => translationFor(post, locale) !== null);
}

export async function findPost(slug: string) {
  const { posts } = await getBlogFeed();
  return posts.find((post) => post.slug === slug) ?? null;
}

/** Up to `count` other posts: same category first, then shared tags, then the newest. */
export function relatedPosts(post: BlogPost, all: BlogPost[], count = 3): BlogPost[] {
  const tags = new Set(post.tags.map((tag) => tag.toLowerCase()));
  const score = (other: BlogPost) =>
    (other.category && other.category === post.category ? 10 : 0) +
    other.tags.filter((tag) => tags.has(tag.toLowerCase())).length;
  return all
    .filter((other) => other.slug !== post.slug)
    .map((other, index) => ({ other, index, points: score(other) }))
    .sort((a, b) => b.points - a.points || a.index - b.index)
    .slice(0, count)
    .map(({ other }) => other);
}

// Pictures are copied into the site at /blog-media/<id>.<ext>, so they load from our own domain
// and CDN instead of a short-lived storage link.
export const BLOG_MEDIA_PATH = "/blog-media/";

export function imageFile(ref: ImageRef) {
  return `${ref.id}.${ref.ext}`;
}

export function imagePath(ref: ImageRef) {
  return `${BLOG_MEDIA_PATH}${imageFile(ref)}`;
}

export async function allImages(): Promise<ImageRef[]> {
  const { posts } = await getBlogFeed();
  const byId = new Map<string, ImageRef>();
  for (const post of posts) for (const ref of post.images) byId.set(ref.id, ref);
  return [...byId.values()];
}

export function imageSourceUrl(id: string) {
  return `${apiBase()}/api/v1/blog/images/${id}`;
}

export const POSTS_PER_PAGE = 12;

export function pageCount(total: number) {
  return Math.max(1, Math.ceil(total / POSTS_PER_PAGE));
}
