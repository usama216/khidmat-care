import { notFound } from "next/navigation";
import { AreaDetailPage } from "@/components/pages/AreaPages";
import { ur } from "@/content/ur";
import { areaCopy, areaName, areaPath, areas, findArea } from "@/content/areas";
import { pageMetadata } from "@/lib/metadata";

type Props = { params: Promise<{ slug: string }> };

// Every area page is built ahead of time; any other slug is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return areas.map((area) => ({ slug: area.slug }));
}

export async function generateMetadata({ params }: Props) {
  const area = findArea((await params).slug);
  if (!area) return {};
  const name = areaName(area, "ur");
  return pageMetadata({
    locale: "ur",
    path: areaPath(area.slug),
    title: areaCopy.ur.metaTitle(name),
    description: areaCopy.ur.metaDescription(name),
  });
}

export default async function Page({ params }: Props) {
  const area = findArea((await params).slug);
  if (!area) notFound();
  return <AreaDetailPage t={ur} area={area} />;
}
