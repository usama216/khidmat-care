import { notFound } from "next/navigation";
import { BlogPostPage } from "@/components/blog/BlogPages";
import { findPostFor, postMetadata, postParams } from "@/components/blog/routes";
import { en } from "@/content/en";

type Props = { params: Promise<{ slug: string }> };

// Every published post is built ahead of time; publishing a post rebuilds the site.
export const dynamicParams = false;

export function generateStaticParams() {
  return postParams("en");
}

export async function generateMetadata({ params }: Props) {
  return postMetadata("en", (await params).slug);
}

export default async function Page({ params }: Props) {
  const post = await findPostFor("en", (await params).slug);
  if (!post) notFound();
  return <BlogPostPage t={en} post={post} />;
}