"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ApiError, apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import type { Page } from "@/features/admin/api";
import type { Translation } from "@/lib/blog/types";

export type PostStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

/** What the website rebuild did after a save. */
export type SiteUpdate = { status: "started" | "not_needed" | "not_configured" | "failed" };

export type PostRow = {
  id: string;
  slug: string;
  status: PostStatus;
  publish_at: string | null;
  live: boolean;
  title: string;
  has_urdu: boolean;
  category: string | null;
  author_name: string;
  updated_at: string;
};

export type PostDetail = {
  id: string;
  slug: string;
  status: PostStatus;
  publish_at: string | null;
  live: boolean;
  category_id: string | null;
  tags: string[];
  cover_image_id: string | null;
  cover_image_url: string | null;
  focus_keyword: string | null;
  author_name: string;
  author_title: string | null;
  reviewer_name: string | null;
  reviewer_title: string | null;
  content_updated_at: string | null;
  created_at: string;
  updated_at: string;
  en: Translation;
  ur: Translation | null;
};

export type PostInput = {
  slug: string;
  status: PostStatus;
  publish_at: string | null;
  category_id: string | null;
  tags: string[];
  cover_image_id: string | null;
  focus_keyword: string | null;
  author_name: string;
  author_title: string | null;
  reviewer_name: string | null;
  reviewer_title: string | null;
  en: Translation;
  ur: Translation | null;
  mark_updated: boolean;
};

export type SavedPost = { post: PostDetail; site_update: SiteUpdate };

export type AdminCategory = {
  id: string;
  slug: string;
  name_en: string;
  name_ur: string | null;
  description_en: string | null;
  description_ur: string | null;
  position: number;
  post_count: number;
};

export type CategoryInput = Omit<AdminCategory, "id" | "post_count">;

export type BlogStatus = { site_rebuild: boolean; translation: boolean };

const KEY = ["admin", "blog"] as const;

function useRefresh() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: KEY });
}

export function useBlogStatus() {
  return useQuery<BlogStatus, ApiError>({
    queryKey: [...KEY, "status"],
    queryFn: () => apiGet<BlogStatus>("/admin/blog/status"),
    staleTime: 5 * 60_000,
  });
}

export function usePosts(filters: { page: number; status?: PostStatus; q?: string }) {
  return useQuery<Page<PostRow>, ApiError>({
    queryKey: [...KEY, "posts", filters],
    queryFn: () => apiGet<Page<PostRow>>("/admin/blog/posts", { ...filters, page_size: 20 }),
    placeholderData: keepPreviousData,
  });
}

export function usePost(id: string | null) {
  return useQuery<PostDetail, ApiError>({
    queryKey: [...KEY, "post", id],
    queryFn: () => apiGet<PostDetail>(`/admin/blog/posts/${id}`),
    enabled: id !== null,
  });
}

export function useSavePost() {
  const refresh = useRefresh();
  return useMutation<SavedPost, ApiError, { id: string | null; body: PostInput }>({
    mutationFn: ({ id, body }) =>
      id ? apiPut<SavedPost>(`/admin/blog/posts/${id}`, body) : apiPost<SavedPost>("/admin/blog/posts", body),
    onSuccess: refresh,
  });
}

export function useDeletePost() {
  const refresh = useRefresh();
  return useMutation<SiteUpdate, ApiError, string>({
    mutationFn: (id) => apiDelete<SiteUpdate>(`/admin/blog/posts/${id}`),
    onSuccess: refresh,
  });
}

export function useTranslate() {
  return useMutation<Translation, ApiError, Translation>({
    mutationFn: (source) => apiPost<Translation>("/admin/blog/translate", { source }),
  });
}

export function useRebuildSite() {
  return useMutation<SiteUpdate, ApiError, void>({
    mutationFn: () => apiPost<SiteUpdate>("/admin/blog/site-update"),
  });
}

export function useCategories() {
  return useQuery<AdminCategory[], ApiError>({
    queryKey: [...KEY, "categories"],
    queryFn: () => apiGet<AdminCategory[]>("/admin/blog/categories"),
  });
}

export function useSaveCategory() {
  const refresh = useRefresh();
  return useMutation<SiteUpdate, ApiError, { id: string | null; body: CategoryInput }>({
    mutationFn: ({ id, body }) =>
      id ? apiPut<SiteUpdate>(`/admin/blog/categories/${id}`, body) : apiPost<SiteUpdate>("/admin/blog/categories", body),
    onSuccess: refresh,
  });
}

export function useDeleteCategory() {
  const refresh = useRefresh();
  return useMutation<SiteUpdate, ApiError, string>({
    mutationFn: (id) => apiDelete<SiteUpdate>(`/admin/blog/categories/${id}`),
    onSuccess: refresh,
  });
}

/** What staff are told after a save, so they know when the change shows on the website. */
export function siteUpdateMessage(update: SiteUpdate): { tone: "good" | "attention" | "neutral"; text: string } {
  switch (update.status) {
    case "started":
      return { tone: "good", text: "Saved. The website is updating and shows this in about 2 to 4 minutes." };
    case "not_configured":
      return {
        tone: "attention",
        text: "Saved, but the website doesn't update by itself yet. Ask the developer to set SITE_DEPLOY_HOOK_URL, or redeploy the site.",
      };
    case "failed":
      return { tone: "attention", text: "Saved, but the website update didn't start. Press “Update website now” to try again." };
    default:
      return { tone: "neutral", text: "Saved." };
  }
}
