import { notFound } from "next/navigation";
import { BlogCategoryPage } from "@/components/blog/BlogPages";
import { categoryMetadata, categoryParams, findCategory } from "@/components/blog/routes";
import { en } from "@/content/en";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return categoryParams("en");
}

export async function generateMetadata({ params }: Props) {
  return categoryMetadata("en", (await params).slug);
}

export default async function Page({ params }: Props) {
  const category = await findCategory("en", (await params).slug);
  if (!category) notFound();
  return <BlogCategoryPage t={en} category={category} />;
}