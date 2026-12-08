import { notFound } from "next/navigation";
import { BlogCategoryPage } from "@/components/blog/BlogPages";
import { categoryMetadata, categoryPageParams, findCategory, pageNumber } from "@/components/blog/routes";
import { en } from "@/content/en";

type Props = { params: Promise<{ slug: string; n: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return categoryPageParams("en");
}

export async function generateMetadata({ params }: Props) {
  const { slug, n } = await params;
  const page = pageNumber(n);
  return page ? categoryMetadata("en", slug, page) : {};
}

export default async function Page({ params }: Props) {
  const { slug, n } = await params;
  const page = pageNumber(n);
  const category = await findCategory("en", slug);
  if (!page || !category) notFound();
  return <BlogCategoryPage t={en} category={category} page={page} />;
}