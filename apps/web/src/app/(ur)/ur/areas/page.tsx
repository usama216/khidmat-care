import { AreasIndexPage } from "@/components/pages/AreaPages";
import { ur } from "@/content/ur";
import { areaCopy, areasPath } from "@/content/areas";
import { pageMetadata } from "@/lib/metadata";

const c = areaCopy.ur.index;

export const metadata = pageMetadata({ locale: "ur", path: areasPath, title: c.metaTitle, description: c.metaDescription });

export default function Page() {
  return <AreasIndexPage t={ur} />;
}
