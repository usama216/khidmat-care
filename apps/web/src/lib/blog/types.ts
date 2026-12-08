import type { Locale } from "@/content/types";

// Mirrors the API's blog feed (GET /api/v1/blog/feed).

export type Faq = { question: string; answer: string };

export type Translation = {
  title: string;
  excerpt: string;
  body: string;
  meta_title: string | null;
  meta_description: string | null;
  cover_alt: string | null;
  faqs: Faq[];
};

export type ImageRef = { id: string; ext: string };

export type BlogCategory = {
  id: string;
  slug: string;
  name_en: string;
  name_ur: string | null;
  description_en: string | null;
  description_ur: string | null;
  position: number;
};

export type BlogPost = {
  slug: string;
  published_at: string;
  updated_at: string;
  category: string | null;
  tags: string[];
  cover: ImageRef | null;
  author_name: string;
  author_title: string | null;
  reviewer_name: string | null;
  reviewer_title: string | null;
  en: Translation;
  ur: Translation | null;
  images: ImageRef[];
};

export type BlogFeed = { categories: BlogCategory[]; posts: BlogPost[] };

export function translationFor(post: BlogPost, locale: Locale): Translation | null {
  return locale === "en" ? post.en : post.ur;
}

export function categoryName(category: BlogCategory, locale: Locale) {
  return locale === "ur" ? category.name_ur || category.name_en : category.name_en;
}

export function categoryDescription(category: BlogCategory, locale: Locale) {
  return locale === "ur" ? category.description_ur || null : category.description_en;
}
