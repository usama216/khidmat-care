import { notFound } from "next/navigation";
import { AreaDetailPage } from "@/components/pages/AreaPages";
import { areaPath, areas, findArea } from "@/content/areas";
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
  return pageMetadata({
    locale: "en",
    path: areaPath(area.slug),
    title: `Physiotherapist at Home in ${area.name}, Lahore | Khidmat Home Care`,
    description: `Verified physiotherapists visit homes in ${area.name}, Lahore for post-surgery rehab, stroke, back and knee pain and elderly care. Price shown before you book.`,
    bilingual: false,
  });
}

export default async function Page({ params }: Props) {
  const area = findArea((await params).slug);
  if (!area) notFound();
  return <AreaDetailPage area={area} />;
}
