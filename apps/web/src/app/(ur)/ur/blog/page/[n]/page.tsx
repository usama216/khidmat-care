import { notFound } from "next/navigation";
import { BlogIndexPage } from "@/components/blog/BlogPages";
import { blogIndexMetadata, blogPageParams, pageNumber } from "@/components/blog/routes";
import { ur } from "@/content/ur";

type Props = { params: Promise<{ n: string }> };

// Page 2 onwards of the article list. Page 1 is /blog/ itself.
export const dynamicParams = false;

export function generateStaticParams() {
  return blogPageParams("ur");
}

export async function generateMetadata({ params }: Props) {
  const n = pageNumber((await params).n);
  return n ? blogIndexMetadata("ur", n) : {};
}

export default async function Page({ params }: Props) {
  const n = pageNumber((await params).n);
  if (!n) notFound();
  return <BlogIndexPage t={ur} page={n} />;
}