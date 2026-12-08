import { notFound } from "next/navigation";
import { BlogCategoryPage } from "@/components/blog/BlogPages";
import { categoryMetadata, categoryPageParams, findCategory, pageNumber } from "@/components/blog/routes";
import { ur } from "@/content/ur";

type Props = { params: Promise<{ slug: string; n: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return categoryPageParams("ur");
}

export async function generateMetadata({ params }: Props) {
  const { slug, n } = await params;
  const page = pageNumber(n);
  return page ? categoryMetadata("ur", slug, page) : {};
}

export default async function Page({ params }: Props) {
  const { slug, n } = await params;
  const page = pageNumber(n);
  const category = await findCategory("ur", slug);
  if (!page || !category) notFound();
  return <BlogCategoryPage t={ur} category={category} page={page} />;
}