import { AreasIndexPage } from "@/components/pages/AreaPages";
import { areasPath } from "@/content/areas";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  locale: "en",
  path: areasPath,
  title: "Home Physiotherapy Areas in Lahore | Khidmat Home Care",
  description:
    "Physiotherapists visit homes across Lahore: DHA, Gulberg, Johar Town, Model Town, Bahria Town, Cantt and more. Find your area and book a home visit.",
  bilingual: false,
});

export default function Page() {
  return <AreasIndexPage />;
}
