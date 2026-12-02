import { FemalePhysioPage } from "@/components/pages/GuidePages";
import { pageMetadata } from "@/lib/metadata";
import { femalePath } from "@/lib/routes";

export const metadata = pageMetadata({
  locale: "en",
  path: femalePath,
  title: "Female Physiotherapist at Home in Lahore | Khidmat Home Care",
  description:
    "Book a verified female physiotherapist for home visits in Lahore: for mothers, elderly women and rehab after surgery. See her fee and free times first.",
  bilingual: false,
});

export default function Page() {
  return <FemalePhysioPage />;
}
