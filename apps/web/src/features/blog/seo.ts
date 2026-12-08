import { site } from "@/config/site";
import { countWords, renderMarkdown, slugify } from "@/lib/blog/markdown";
import type { Translation } from "@/lib/blog/types";

/**
 * The editor's checklist: the things that most often decide whether a health article ranks.
 * Advice, not rules; nothing here stops a post from being published.
 */

export type Check = { id: string; ok: boolean; label: string; tip: string };

export const TITLE_SUFFIX = ` | ${site.name}`;

/** The title search results show: the search title, or the article title plus the brand. */
export function searchTitle(t: Translation) {
  return t.meta_title?.trim() || `${t.title.trim()}${TITLE_SUFFIX}`;
}

export function searchDescription(t: Translation) {
  return t.meta_description?.trim() || t.excerpt.trim();
}

function has(text: string, keyword: string) {
  return text.toLowerCase().includes(keyword.toLowerCase());
}

export function seoChecks({
  t,
  slug,
  keyword,
  hasCover,
  hasReviewer,
}: {
  t: Translation;
  slug: string;
  keyword: string;
  hasCover: boolean;
  hasReviewer: boolean;
}): Check[] {
  const kw = keyword.trim();
  const title = searchTitle(t);
  const description = searchDescription(t);
  const words = countWords(t.body);
  const { headings } = renderMarkdown(t.body, { image: () => "#", siteUrl: site.url });
  const h2 = headings.filter((heading) => heading.depth === 2);
  const firstWords = t.body.split(/\s+/).slice(0, 120).join(" ");
  const internalLinks = (t.body.match(/\]\((\/|https?:\/\/(www\.)?khidmathomecare\.com)/g) ?? []).length;
  const images = t.body.match(/!\[[^\]]*]\([^)]*\)/g) ?? [];
  const imagesWithoutAlt = images.filter((image) => /^!\[\s*]/.test(image)).length;

  const checks: Check[] = [
    {
      id: "keyword",
      ok: kw.length > 0,
      label: "Focus keyword chosen",
      tip: "Write the search you want this article to rank for, e.g. “back pain exercises”.",
    },
  ];
  if (kw) {
    checks.push(
      { id: "kw-title", ok: has(t.title, kw) || has(title, kw), label: "Keyword in the title", tip: "Put the keyword near the start of the title." },
      { id: "kw-desc", ok: has(description, kw), label: "Keyword in the search description", tip: "Use it once, naturally, in the search description." },
      { id: "kw-intro", ok: has(firstWords, kw), label: "Keyword in the first paragraph", tip: "Mention it early so readers and Google know the topic." },
      {
        id: "kw-slug",
        ok: slugify(kw).split("-").every((part) => slug.includes(part)),
        label: "Keyword in the URL",
        tip: "Keep the URL short and include the keyword's words.",
      },
      { id: "kw-h2", ok: h2.some((heading) => has(heading.text, kw)), label: "Keyword in a heading", tip: "Use it, or a close variation, in one H2." },
    );
  }
  checks.push(
    {
      id: "title-length",
      ok: title.length >= 30 && title.length <= 65,
      label: `Search title length (${title.length}/65)`,
      tip: "Aim for 30 to 65 characters so Google shows the whole title.",
    },
    {
      id: "desc-length",
      ok: description.length >= 110 && description.length <= 160,
      label: `Search description length (${description.length}/160)`,
      tip: "Aim for 110 to 160 characters that make people want to click.",
    },
    {
      id: "length",
      ok: words >= 700,
      label: `Article length (${words} words)`,
      tip: "Helpful health articles usually run 700 to 1,500 words.",
    },
    { id: "headings", ok: h2.length >= 2, label: "Split into sections", tip: "Use at least two H2 headings; they also build the contents box." },
    {
      id: "internal",
      ok: internalLinks >= 1,
      label: "Links to our own pages",
      tip: "Link to a related service, area page or article, e.g. [stroke rehab](/services/stroke/).",
    },
    { id: "cover", ok: hasCover && Boolean(t.cover_alt?.trim()), label: "Cover picture with a description", tip: "Add a cover and describe it in “Cover picture description”." },
    { id: "alts", ok: imagesWithoutAlt === 0, label: "Every picture is described", tip: "Write what each picture shows inside the [ ] of its Markdown." },
    { id: "faqs", ok: t.faqs.length >= 2, label: "Questions and answers", tip: "Add 2 to 5 real questions patients ask; Google can show them in results." },
    { id: "reviewer", ok: hasReviewer, label: "Reviewed by a physiotherapist", tip: "Health articles earn more trust when a qualified person checks them." },
  );
  return checks;
}
