import { site } from "@/config/site";
import type { Locale } from "@/content/types";
import { blogCopy, blogPostPath } from "@/content/blog";
import { escapeHtml } from "./markdown";
import { postsFor } from "./feed";
import { localePath } from "@/lib/routes";

/** The newest articles as an RSS feed, for feed readers and tools that share new posts. */
export async function rssFeed(locale: Locale) {
  const copy = blogCopy[locale];
  const posts = (await postsFor(locale)).slice(0, 30);
  const home = `${site.url}${localePath(locale, "/blog/")}`;
  const items = posts
    .map((post) => {
      const t = locale === "en" ? post.en : post.ur!;
      const url = `${site.url}${localePath(locale, blogPostPath(post.slug))}`;
      return `    <item>
      <title>${escapeHtml(t.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(post.published_at).toUTCString()}</pubDate>
      <description>${escapeHtml(t.excerpt)}</description>
    </item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeHtml(copy.metaTitle)}</title>
    <link>${home}</link>
    <description>${escapeHtml(copy.metaDescription)}</description>
    <language>${locale === "en" ? "en-PK" : "ur-PK"}</language>
    <atom:link href="${home}rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}