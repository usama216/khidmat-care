import { AreasIndexPage } from "@/components/pages/AreaPages";
import { en } from "@/content/en";
import { areaCopy, areasPath } from "@/content/areas";
import { pageMetadata } from "@/lib/metadata";

const c = areaCopy.en.index;

export const metadata = pageMetadata({ locale: "en", path: areasPath, title: c.metaTitle, description: c.metaDescription });

export default function Page() {
  return <AreasIndexPage t={en} />;
}
