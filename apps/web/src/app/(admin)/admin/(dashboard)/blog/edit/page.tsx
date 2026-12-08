import type { Metadata } from "next";
import { Suspense } from "react";
import { BlogEditorPage } from "@/features/blog/BlogEditorPage";

export const metadata: Metadata = { title: "Article" };

export default function Page() {
  return (
    <Suspense>
      <BlogEditorPage />
    </Suspense>
  );
}
