import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { blogCategoryPath, blogPath, blogPostPath } from "@/content/blog";
import { getBlogFeed, imagePath } from "@/lib/blog/feed";
import { bilingualPaths, englishOnlyPaths, localePath } from "@/lib/routes";

// When the public pages last changed. Update it with the content: search engines ignore dates
// that move on every deploy.
const CONTENT_UPDATED = "2026-12-08";

export const dynamic = "force-static";

function pair(path: string, lastModified: string, hasUrdu: boolean, images?: string[]): MetadataRoute.Sitemap {
  const en = `${site.url}${path}`;
  if (!hasUrdu) return [{ url: en, lastModified, images }];
  const ur = `${site.url}${localePath("ur", path)}`;
  const entry = { lastModified, images, alternates: { languages: { en, ur, "x-default": en } } };
  return [
    { url: en, ...entry },
    { url: ur, ...entry },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [];
  for (const path of bilingualPaths) pages.push(...pair(path, CONTENT_UPDATED, true));
  for (const path of englishOnlyPaths) pages.push({ url: `${site.url}${path}`, lastModified: CONTENT_UPDATED });

  // The blog. Each post carries its own date, so search engines revisit only what changed.
  const { posts, categories } = await getBlogFeed();
  const newest = posts[0]?.updated_at ?? CONTENT_UPDATED;
  pages.push(...pair(blogPath, newest, true));
  for (const category of categories) {
    const inCategory = posts.filter((post) => post.category === category.slug);
    if (!inCategory.length) continue;
    pages.push(...pair(blogCategoryPath(category.slug), inCategory[0].updated_at, inCategory.some((post) => post.ur)));
  }
  for (const post of posts) {
    const images = post.cover ? [`${site.url}${imagePath(post.cover)}`] : undefined;
    pages.push(...pair(blogPostPath(post.slug), post.updated_at, post.ur !== null, images));
  }
  return pages;
}
