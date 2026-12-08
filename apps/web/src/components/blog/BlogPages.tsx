import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, Clock, ShieldAlert, UserRound } from "lucide-react";
import type { Dictionary, Locale } from "@/content/types";
import { blogCopy, blogCategoryPath, blogPagePath, blogPath, blogPostPath } from "@/content/blog";
import { site } from "@/config/site";
import { cn } from "@/lib/cn";
import { findPhysioPath, linkPath, localePath } from "@/lib/routes";
import { whatsappUrl } from "@/lib/whatsapp";
import { readingMinutes, renderMarkdown, countWords } from "@/lib/blog/markdown";
import { POSTS_PER_PAGE, getBlogFeed, imagePath, pageCount, postsFor, relatedPosts } from "@/lib/blog/feed";
import {
  categoryDescription,
  categoryName,
  translationFor,
  type BlogCategory,
  type BlogPost,
  type Translation,
} from "@/lib/blog/types";
import { buttonClasses } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { Faq } from "@/components/landing/Faq";
import { Breadcrumbs, ContactButtons, CtaBand, JsonLd, PageHero, type Crumb } from "@/components/site/blocks";
import { SiteShell } from "@/components/site/SiteShell";
import { ShareButtons } from "./ShareButtons";

function formatDate(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Karachi",
  }).format(new Date(iso));
}

function sameDay(a: string, b: string) {
  return formatDate(a, "en") === formatDate(b, "en");
}

function coverUrl(post: BlogPost) {
  return post.cover ? imagePath(post.cover) : null;
}

function absolute(path: string) {
  return `${site.url}${path}`;
}

/** Each language's address of a post, category or list page. */
function href(locale: Locale, path: string) {
  return localePath(locale, path);
}

function minutesFor(translation: Translation) {
  return readingMinutes(countWords(translation.body));
}

function categoryOf(post: BlogPost, categories: BlogCategory[]) {
  return categories.find((category) => category.slug === post.category) ?? null;
}

function PostMeta({ post, translation, locale }: { post: BlogPost; translation: Translation; locale: Locale }) {
  const copy = blogCopy[locale];
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-500">
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays className="size-4" aria-hidden="true" />
        <time dateTime={post.published_at}>{formatDate(post.published_at, locale)}</time>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Clock className="size-4" aria-hidden="true" />
        {copy.minRead(minutesFor(translation))}
      </span>
    </p>
  );
}

function PostCard({
  post,
  locale,
  categories,
  featured = false,
}: {
  post: BlogPost;
  locale: Locale;
  categories: BlogCategory[];
  featured?: boolean;
}) {
  const translation = translationFor(post, locale);
  if (!translation) return null;
  const category = categoryOf(post, categories);
  const cover = coverUrl(post);
  const url = href(locale, blogPostPath(post.slug));
  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-[1.75rem] bg-white ring-1 ring-stone-200/80 transition hover:-translate-y-0.5 hover:shadow-[0_24px_50px_-30px_rgba(18,26,46,0.35)] hover:ring-brand-200",
        featured && "lg:grid lg:grid-cols-[1.15fr_1fr]",
      )}
    >
      <div className={cn("relative aspect-[16/9] overflow-hidden bg-sand-100", featured && "lg:aspect-auto lg:min-h-80")}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- static export serves pictures as they are
          <img
            src={cover}
            alt={translation.cover_alt || translation.title}
            loading={featured ? "eager" : "lazy"}
            decoding="async"
            className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(30rem_16rem_at_20%_0%,var(--color-brand-200),transparent_70%),radial-gradient(24rem_14rem_at_100%_100%,var(--color-sand-200),transparent_70%)]"
          />
        )}
      </div>
      <div className={cn("flex flex-1 flex-col p-6 sm:p-7", featured && "lg:justify-center lg:p-10")}>
        {category ? (
          <p className="text-xs font-semibold tracking-wide text-brand-700 uppercase ur:text-sm ur:normal-case ur:tracking-normal">
            {categoryName(category, locale)}
          </p>
        ) : null}
        <h3
          className={cn(
            "mt-2 font-semibold tracking-tight text-balance text-stone-900 ur:leading-[1.7]",
            featured ? "text-2xl sm:text-3xl" : "text-xl",
          )}
        >
          <a href={url} className="after:absolute after:inset-0 focus-visible:outline-none">
            {translation.title}
          </a>
        </h3>
        <p className={cn("mt-3 text-stone-600 ur:leading-loose", featured ? "line-clamp-4 text-lg" : "line-clamp-3")}>
          {translation.excerpt}
        </p>
        <div className="mt-auto pt-5">
          <PostMeta post={post} translation={translation} locale={locale} />
        </div>
      </div>
    </article>
  );
}

function CategoryNav({
  locale,
  categories,
  active,
}: {
  locale: Locale;
  categories: BlogCategory[];
  active: string | null;
}) {
  if (categories.length === 0) return null;
  const chip =
    "inline-flex items-center rounded-full px-4 py-2 text-sm font-medium ring-1 transition whitespace-nowrap";
  return (
    <nav aria-label={blogCopy[locale].all} className="-mx-1 overflow-x-auto pb-1">
      <ul className="flex gap-2 px-1">
        <li>
          <a
            href={href(locale, blogPath)}
            aria-current={active === null ? "page" : undefined}
            className={cn(
              chip,
              active === null
                ? "bg-brand-700 text-white ring-brand-700"
                : "bg-white text-stone-700 ring-stone-200 hover:ring-brand-300",
            )}
          >
            {blogCopy[locale].all}
          </a>
        </li>
        {categories.map((category) => (
          <li key={category.slug}>
            <a
              href={href(locale, blogCategoryPath(category.slug))}
              aria-current={active === category.slug ? "page" : undefined}
              className={cn(
                chip,
                active === category.slug
                  ? "bg-brand-700 text-white ring-brand-700"
                  : "bg-white text-stone-700 ring-stone-200 hover:ring-brand-300",
              )}
            >
              {categoryName(category, locale)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Pagination({ locale, page, pages, category }: { locale: Locale; page: number; pages: number; category?: string }) {
  if (pages <= 1) return null;
  const copy = blogCopy[locale];
  const link = "inline-flex items-center gap-2 font-semibold text-brand-700 hover:text-brand-900";
  return (
    <nav aria-label={copy.page(page)} className="mt-12 flex items-center justify-between gap-4 border-t border-stone-200 pt-8">
      {page > 1 ? (
        <a href={href(locale, blogPagePath(page - 1, category))} rel="prev" className={link}>
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
          {copy.newer}
        </a>
      ) : (
        <span />
      )}
      <span className="text-sm text-stone-500">
        {page} / {pages}
      </span>
      {page < pages ? (
        <a href={href(locale, blogPagePath(page + 1, category))} rel="next" className={link}>
          {copy.older}
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
        </a>
      ) : (
        <span />
      )}
    </nav>
  );
}

function EmptyBlog({ t, locale }: { t: Dictionary; locale: Locale }) {
  const copy = blogCopy[locale];
  return (
    <div className="rounded-[1.75rem] bg-white p-10 text-center ring-1 ring-stone-200/80">
      <h2 className="text-2xl font-semibold text-stone-900 ur:leading-[1.7]">{copy.empty}</h2>
      <p className="mx-auto mt-3 max-w-xl text-stone-600">{copy.emptyLead}</p>
      <ContactButtons t={t} className="mt-7 justify-center" />
    </div>
  );
}

function PostGrid({
  posts,
  locale,
  categories,
  featureFirst,
}: {
  posts: BlogPost[];
  locale: Locale;
  categories: BlogCategory[];
  featureFirst: boolean;
}) {
  const [first, ...rest] = posts;
  const grid = featureFirst ? rest : posts;
  return (
    <div className="space-y-8">
      {featureFirst && first ? <PostCard post={first} locale={locale} categories={categories} featured /> : null}
      {grid.length ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {grid.map((post) => (
            <PostCard key={post.slug} post={post} locale={locale} categories={categories} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function listJsonLd(locale: Locale, url: string, name: string, description: string, posts: BlogPost[]) {
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${absolute(url)}#blog`,
    url: absolute(url),
    name,
    description,
    inLanguage: locale,
    publisher: { "@id": `${site.url}/#organization` },
    blogPost: posts.map((post) => {
      const translation = translationFor(post, locale)!;
      return {
        "@type": "BlogPosting",
        headline: translation.title,
        url: absolute(href(locale, blogPostPath(post.slug))),
        datePublished: post.published_at,
        dateModified: post.updated_at,
        image: post.cover ? absolute(imagePath(post.cover)) : undefined,
      };
    }),
  };
}

/** Which page numbers exist for a list of posts, for generateStaticParams. Page 1 is the front page. */
export function laterPages(total: number) {
  return Array.from({ length: pageCount(total) - 1 }, (_, i) => i + 2);
}

export async function BlogIndexPage({ t, page = 1 }: { t: Dictionary; page?: number }) {
  const locale = t.locale;
  const copy = blogCopy[locale];
  const posts = await postsFor(locale);
  const { categories } = await getBlogFeed();
  const used = categories.filter((category) => posts.some((post) => post.category === category.slug));
  const pages = pageCount(posts.length);
  const shown = posts.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE);
  const path = blogPagePath(page);
  const crumbs: Crumb[] = page > 1 ? [{ label: copy.nav, path: blogPath }, { label: copy.page(page), path }] : [{ label: copy.nav, path: blogPath }];

  return (
    <SiteShell t={t} path={path} translated={page === 1}>
      <PageHero t={t} crumbs={crumbs} eyebrow={copy.eyebrow} title={copy.title} lead={copy.lead} />
      <section className="shell py-12 sm:py-16">
        <CategoryNav locale={locale} categories={used} active={null} />
        <div className="mt-8">
          {shown.length ? (
            <PostGrid posts={shown} locale={locale} categories={categories} featureFirst={page === 1} />
          ) : (
            <EmptyBlog t={t} locale={locale} />
          )}
        </div>
        <Pagination locale={locale} page={page} pages={pages} />
      </section>
      <BlogCta t={t} locale={locale} />
      <JsonLd data={listJsonLd(locale, href(locale, path), copy.title, copy.lead, shown)} />
    </SiteShell>
  );
}

export async function BlogCategoryPage({ t, category, page = 1 }: { t: Dictionary; category: BlogCategory; page?: number }) {
  const locale = t.locale;
  const copy = blogCopy[locale];
  const { categories } = await getBlogFeed();
  const all = await postsFor(locale);
  const posts = all.filter((post) => post.category === category.slug);
  const used = categories.filter((item) => all.some((post) => post.category === item.slug));
  const pages = pageCount(posts.length);
  const shown = posts.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE);
  const name = categoryName(category, locale);
  const lead = categoryDescription(category, locale) || copy.categoryLead(name);
  const path = blogPagePath(page, category.slug);
  const crumbs: Crumb[] = [
    { label: copy.nav, path: blogPath },
    { label: name, path: blogCategoryPath(category.slug) },
    ...(page > 1 ? [{ label: copy.page(page), path }] : []),
  ];
  const otherLanguage: Locale = locale === "en" ? "ur" : "en";
  const translated = page === 1 && (await postsFor(otherLanguage)).some((post) => post.category === category.slug);

  return (
    <SiteShell t={t} path={path} translated={translated}>
      <PageHero t={t} crumbs={crumbs} eyebrow={copy.eyebrow} title={name} lead={lead} />
      <section className="shell py-12 sm:py-16">
        <CategoryNav locale={locale} categories={used} active={category.slug} />
        <div className="mt-8">
          <PostGrid posts={shown} locale={locale} categories={categories} featureFirst={false} />
        </div>
        <Pagination locale={locale} page={page} pages={pages} category={category.slug} />
      </section>
      <BlogCta t={t} locale={locale} />
      <JsonLd data={listJsonLd(locale, href(locale, path), name, lead, shown)} />
    </SiteShell>
  );
}

function BlogCta({ t, locale }: { t: Dictionary; locale: Locale }) {
  const copy = blogCopy[locale];
  return (
    <CtaBand title={copy.ctaTitle} desc={copy.ctaText}>
      <a
        href={whatsappUrl(t.hero.whatsappMessage)}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses("light", "lg")}
      >
        <WhatsAppIcon className="size-5" />
        {copy.ctaBook}
      </a>
      <a href={linkPath(locale, findPhysioPath)} className={buttonClasses("ghost", "lg", "text-white hover:bg-white/10")}>
        {copy.ctaFind}
        <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
      </a>
    </CtaBand>
  );
}

function Toc({ locale, headings }: { locale: Locale; headings: { id: string; text: string; depth: 2 | 3 }[] }) {
  if (headings.length < 2) return null;
  return (
    <ol className="space-y-2 text-[0.95rem]">
      {headings.map((heading) => (
        <li key={heading.id} className={heading.depth === 3 ? "ps-4" : undefined}>
          <a
            href={`#${heading.id}`}
            className="text-stone-600 transition hover:text-brand-800 ur:leading-loose"
            lang={locale}
          >
            {heading.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

function People({ post, locale }: { post: BlogPost; locale: Locale }) {
  const copy = blogCopy[locale];
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:gap-8">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sand-100 text-brand-800 ring-1 ring-sand-200">
          <UserRound className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm leading-snug">
          <span className="block text-stone-500">{copy.writtenBy}</span>
          <span className="font-semibold text-stone-900">{post.author_name}</span>
          {post.author_title ? <span className="block text-stone-500">{post.author_title}</span> : null}
        </p>
      </div>
      {post.reviewer_name ? (
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-200">
            <BadgeCheck className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm leading-snug">
            <span className="block text-stone-500">{copy.reviewedBy}</span>
            <span className="font-semibold text-stone-900">{post.reviewer_name}</span>
            {post.reviewer_title ? <span className="block text-stone-500">{post.reviewer_title}</span> : null}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export async function BlogPostPage({ t, post }: { t: Dictionary; post: BlogPost }) {
  const locale = t.locale;
  const copy = blogCopy[locale];
  const translation = translationFor(post, locale)!;
  const { categories } = await getBlogFeed();
  const category = categoryOf(post, categories);
  const images = new Map(post.images.map((ref) => [ref.id, imagePath(ref)]));
  const { html, headings, words } = renderMarkdown(translation.body, {
    image: (id) => images.get(id) ?? null,
    siteUrl: site.url,
  });
  const path = blogPostPath(post.slug);
  const url = absolute(href(locale, path));
  const cover = coverUrl(post);
  const updated = !sameDay(post.published_at, post.updated_at);
  const related = relatedPosts(post, await postsFor(locale));
  const crumbs: Crumb[] = [
    { label: copy.nav, path: blogPath },
    ...(category ? [{ label: categoryName(category, locale), path: blogCategoryPath(category.slug) }] : []),
    { label: translation.title, path },
  ];

  const person = (name: string, title: string | null) => ({ "@type": "Person", name, jobTitle: title ?? undefined });

  return (
    <SiteShell t={t} path={path} translated={post.ur !== null}>
      <article lang={locale}>
        <header className="relative isolate overflow-hidden border-b border-stone-200/70">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_85%_-10%,var(--color-brand-100),transparent_70%),radial-gradient(40rem_24rem_at_0%_0%,var(--color-sand-100),transparent_70%)]"
          />
          <div className="shell py-10 sm:py-14">
            <Breadcrumbs t={t} items={crumbs} />
            <div className="mt-8 max-w-3xl">
              {category ? (
                <a
                  href={href(locale, blogCategoryPath(category.slug))}
                  className="text-sm font-semibold tracking-wide text-brand-700 uppercase hover:text-brand-900 ur:normal-case ur:tracking-normal"
                >
                  {categoryName(category, locale)}
                </a>
              ) : null}
              <h1 className="mt-3 text-[2.1rem] leading-[1.12] font-semibold tracking-[-0.03em] text-balance text-stone-900 sm:text-5xl ur:text-[2rem] ur:leading-[1.6] ur:sm:text-[2.5rem]">
                {translation.title}
              </h1>
              <p className="mt-5 text-lg text-pretty text-stone-600 sm:text-xl sm:leading-relaxed ur:leading-loose">
                {translation.excerpt}
              </p>
              <div className="mt-7 space-y-5">
                <People post={post} locale={locale} />
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-500">
                  <span>
                    {copy.published} <time dateTime={post.published_at}>{formatDate(post.published_at, locale)}</time>
                  </span>
                  {updated ? (
                    <span>
                      {copy.updated} <time dateTime={post.updated_at}>{formatDate(post.updated_at, locale)}</time>
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-4" aria-hidden="true" />
                    {copy.minRead(readingMinutes(words))}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </header>

        <div className="shell py-10 sm:py-14">
          {cover ? (
            <figure className="mx-auto mb-10 max-w-5xl overflow-hidden rounded-[2rem] bg-sand-100 ring-1 ring-stone-200/80 sm:mb-14">
              {/* eslint-disable-next-line @next/next/no-img-element -- static export serves pictures as they are */}
              <img
                src={cover}
                alt={translation.cover_alt || translation.title}
                fetchPriority="high"
                decoding="async"
                className="aspect-[16/9] w-full object-cover"
              />
            </figure>
          ) : null}

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-14">
            <div className="min-w-0">
              {headings.length >= 2 ? (
                <details className="mb-8 rounded-[1.25rem] bg-white p-5 ring-1 ring-stone-200/80 lg:hidden">
                  <summary className="cursor-pointer font-semibold text-stone-900">{copy.contents}</summary>
                  <div className="mt-4">
                    <Toc locale={locale} headings={headings} />
                  </div>
                </details>
              ) : null}

              <div className="article max-w-[46rem]" dangerouslySetInnerHTML={{ __html: html }} />

              {post.tags.length ? (
                <div className="mt-10 flex max-w-[46rem] flex-wrap items-center gap-2">
                  <span className="me-1 text-sm font-medium text-stone-500">{copy.tags}</span>
                  {post.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-sand-100 px-3 py-1 text-sm text-stone-700 ring-1 ring-sand-200">
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="mt-8 flex max-w-[46rem] flex-wrap items-center justify-between gap-4 border-y border-stone-200 py-5">
                <ShareButtons
                  url={url}
                  title={translation.title}
                  labels={{ share: copy.share, copyLink: copy.copyLink, copied: copy.copied }}
                />
              </div>

              <aside className="mt-8 flex max-w-[46rem] gap-3 rounded-[1.25rem] bg-sand-50 p-5 text-sm text-stone-600 ring-1 ring-sand-200/70">
                <ShieldAlert className="mt-0.5 size-5 shrink-0 text-brand-700" aria-hidden="true" />
                <p className="ur:leading-loose">
                  <strong className="text-stone-900">{copy.disclaimerTitle}: </strong>
                  {copy.disclaimer}
                </p>
              </aside>
            </div>

            <aside className="hidden lg:block">
              <div className="sticky top-24 space-y-6">
                {headings.length >= 2 ? (
                  <nav aria-label={copy.contents} className="rounded-[1.5rem] bg-white p-6 ring-1 ring-stone-200/80">
                    <p className="font-semibold text-stone-900">{copy.contents}</p>
                    <div className="mt-4">
                      <Toc locale={locale} headings={headings} />
                    </div>
                  </nav>
                ) : null}
                <div className="rounded-[1.5rem] bg-brand-900 p-6 text-white">
                  <p className="text-lg font-semibold ur:leading-loose">{copy.sidebarTitle}</p>
                  <p className="mt-2 text-sm text-brand-100/85 ur:leading-loose">{copy.sidebarText}</p>
                  <a
                    href={whatsappUrl(t.hero.whatsappMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClasses("light", "md", "mt-5 w-full")}
                  >
                    <WhatsAppIcon className="size-5" />
                    {copy.ctaBook}
                  </a>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </article>

      {translation.faqs.length ? (
        <Faq
          t={t}
          items={translation.faqs.map((faq) => ({ q: faq.question, a: faq.answer }))}
          eyebrow={copy.faqEyebrow}
          title={copy.faqTitle}
          schema
        />
      ) : null}

      {related.length ? (
        <section className="shell py-16 sm:py-20" aria-labelledby="related-title">
          <h2 id="related-title" className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            {copy.related}
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <PostCard key={item.slug} post={item} locale={locale} categories={categories} />
            ))}
          </div>
        </section>
      ) : null}

      <BlogCta t={t} locale={locale} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BlogPosting",
              "@id": `${url}#article`,
              mainEntityOfPage: { "@id": url },
              headline: translation.title,
              description: translation.meta_description || translation.excerpt,
              image: cover ? [absolute(cover)] : [absolute("/og.png")],
              datePublished: post.published_at,
              dateModified: post.updated_at,
              inLanguage: locale,
              wordCount: words,
              keywords: post.tags.length ? post.tags.join(", ") : undefined,
              articleSection: category ? categoryName(category, locale) : undefined,
              author: person(post.author_name, post.author_title),
              publisher: { "@id": `${site.url}/#organization` },
              isPartOf: { "@id": `${absolute(href(locale, blogPath))}#blog` },
            },
            {
              "@type": "WebPage",
              "@id": url,
              url,
              name: translation.meta_title || translation.title,
              inLanguage: locale,
              lastReviewed: post.reviewer_name ? post.updated_at : undefined,
              reviewedBy: post.reviewer_name ? person(post.reviewer_name, post.reviewer_title) : undefined,
            },
          ],
        }}
      />
    </SiteShell>
  );
}
