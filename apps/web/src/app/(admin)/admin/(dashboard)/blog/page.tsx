import type { Metadata } from "next";
import { BlogPostsPage } from "@/features/blog/BlogPostsPage";

export const metadata: Metadata = { title: "Blog" };

export default function Page() {
  return <BlogPostsPage />;
}
