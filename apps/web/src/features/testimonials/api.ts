"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ApiError, apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { Page } from "@/features/admin/api";

export type TestimonialStatus = "PENDING" | "PUBLISHED" | "HIDDEN";
export type TestimonialSource = "WEBSITE" | "WHATSAPP" | "PHONE" | "IN_PERSON";

/** What the website shows. */
export type PublicTestimonial = {
  id: string;
  name: string;
  area: string | null;
  service: string | null;
  rating: number;
  quote: string;
  source: TestimonialSource;
  published_at: string | null;
};

export type Testimonial = PublicTestimonial & {
  phone: string | null;
  status: TestimonialStatus;
  consent: boolean;
  note: string | null;
  created_at: string;
  added_by_name: string | null;
};

export type FeedbackPayload = {
  name: string;
  phone: string;
  area: string | null;
  service: string | null;
  rating: number;
  quote: string;
  consent: boolean;
  website: string; // Honeypot: stays empty for real visitors.
};

export type TestimonialInput = {
  name: string;
  phone: string | null;
  area: string | null;
  service: string | null;
  rating: number;
  quote: string;
  source: TestimonialSource;
  consent: boolean;
  note: string | null;
  publish: boolean;
};

export type TestimonialChanges = Partial<Omit<TestimonialInput, "publish" | "source" | "phone">> & {
  status?: TestimonialStatus;
};

export function fetchPublishedTestimonials(limit = 12) {
  return apiGet<PublicTestimonial[]>("/testimonials", { limit });
}

export function sendFeedback(payload: FeedbackPayload) {
  return apiPost<{ status: "received" }>("/testimonials", payload);
}

const KEY = ["admin", "testimonials"] as const;

export function useTestimonials(filters: { page: number; status?: TestimonialStatus }) {
  return useQuery<Page<Testimonial>, ApiError>({
    queryKey: [...KEY, filters],
    queryFn: () => apiGet<Page<Testimonial>>("/admin/testimonials", { ...filters, page_size: 20 }),
    placeholderData: keepPreviousData,
  });
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: KEY });
}

export function useAddTestimonial() {
  const refresh = useRefresh();
  return useMutation<Testimonial, ApiError, TestimonialInput>({
    mutationFn: (body) => apiPost<Testimonial>("/admin/testimonials", body),
    onSuccess: refresh,
  });
}

export function useUpdateTestimonial() {
  const refresh = useRefresh();
  return useMutation<Testimonial, ApiError, { id: string } & TestimonialChanges>({
    mutationFn: ({ id, ...body }) => apiPatch<Testimonial>(`/admin/testimonials/${id}`, body),
    onSuccess: refresh,
  });
}

export function useDeleteTestimonial() {
  const refresh = useRefresh();
  return useMutation<void, ApiError, string>({
    mutationFn: (id) => apiDelete(`/admin/testimonials/${id}`),
    onSuccess: refresh,
  });
}
