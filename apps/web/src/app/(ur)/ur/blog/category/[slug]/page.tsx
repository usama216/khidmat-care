import { notFound } from "next/navigation";
import { BlogCategoryPage } from "@/components/blog/BlogPages";
import { categoryMetadata, categoryParams, findCategory } from "@/components/blog/routes";
import { ur } from "@/content/ur";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return categoryParams("ur");
}

export async function generateMetadata({ params }: Props) {
  return categoryMetadata("ur", (await params).slug);
}

export default async function Page({ params }: Props) {
  const category = await findCategory("ur", (await params).slug);
  if (!category) notFound();
  return <BlogCategoryPage t={ur} category={category} />;
}