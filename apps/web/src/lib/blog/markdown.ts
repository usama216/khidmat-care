import { Marked, Renderer, type RendererObject, type Tokens } from "marked";

/**
 * Blog posts are written in Markdown. The same renderer builds the public pages and the editor's
 * preview, so what staff see is what readers get.
 *
 * Raw HTML in a post is shown as text, never run, so a post can't add scripts or break the page.
 */

export type Heading = { id: string; text: string; depth: 2 | 3 };

export type Rendered = { html: string; headings: Heading[]; words: number };

/** Turns a picture's file id into its address, or null when it isn't available. */
export type ImageResolver = (fileId: string) => string | null;

const IMAGE_SCHEME = "blog-image:";

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** "Why does my back hurt?" -> "why-does-my-back-hurt". Keeps Urdu letters for Urdu headings. */
export function slugify(text: string) {
  return (
    text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/<[^>]*>/g, "")
      .replace(/&[a-z#0-9]+;/g, "")
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/[\s-]+/g, "-")
      .slice(0, 80) || "section"
  );
}

function plainText(html: string) {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function safeHref(href: string) {
  const value = href.trim();
  if (/^(https?:|mailto:|tel:)/i.test(value) || value.startsWith("/") || value.startsWith("#")) return value;
  return null;
}

export function countWords(markdown: string) {
  const text = markdown
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|~-]/g, " ");
  return text.split(/\s+/).filter(Boolean).length;
}

/** About 200 words a minute, never less than one. */
export function readingMinutes(words: number) {
  return Math.max(1, Math.round(words / 200));
}

export function renderMarkdown(
  markdown: string,
  { image, siteUrl }: { image: ImageResolver; siteUrl: string },
): Rendered {
  const headings: Heading[] = [];
  const used = new Map<string, number>();
  const siteHost = new URL(siteUrl).host;

  const renderer: RendererObject = {
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escapeHtml(text);
    },

    heading({ tokens, depth }: Tokens.Heading) {
      const inner = this.parser.parseInline(tokens);
      // The post title is the page's only h1, so headings in the body start at h2.
      const level = Math.min(Math.max(depth, 2), 4);
      const base = slugify(plainText(inner));
      const count = used.get(base) ?? 0;
      used.set(base, count + 1);
      const id = count ? `${base}-${count + 1}` : base;
      if (level === 2 || level === 3) headings.push({ id, text: plainText(inner), depth: level });
      return `<h${level} id="${escapeHtml(id)}">${inner}</h${level}>\n`;
    },

    link({ href, title, tokens }: Tokens.Link) {
      const inner = this.parser.parseInline(tokens);
      const target = safeHref(href);
      if (!target) return inner;
      let external = false;
      if (/^https?:/i.test(target)) {
        try {
          external = new URL(target).host !== siteHost;
        } catch {
          return inner;
        }
      }
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
      const rel = external ? ' target="_blank" rel="noopener noreferrer"' : "";
      return `<a href="${escapeHtml(target)}"${titleAttr}${rel}>${inner}</a>`;
    },

    image({ href, title, text }: Tokens.Image) {
      let src: string | null = null;
      if (href.startsWith(IMAGE_SCHEME)) src = image(href.slice(IMAGE_SCHEME.length));
      else if (/^https:\/\//i.test(href)) src = href;
      if (!src) return "";
      const caption = title ? `<figcaption>${escapeHtml(title)}</figcaption>` : "";
      return `<figure><img src="${escapeHtml(src)}" alt="${escapeHtml(text)}" loading="lazy" decoding="async" />${caption}</figure>`;
    },

    // Wide tables scroll sideways on phones instead of breaking the layout.
    table(token: Tokens.Table) {
      return `<div class="table-wrap">${Renderer.prototype.table.call(this, token)}</div>`;
    },
  };

  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({ renderer });
  const html = marked.parse(markdown, { async: false });
  return { html, headings, words: countWords(markdown) };
}
