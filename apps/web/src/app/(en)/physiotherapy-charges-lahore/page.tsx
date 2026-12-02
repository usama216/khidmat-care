import { ChargesPage } from "@/components/pages/GuidePages";
import { pageMetadata } from "@/lib/metadata";
import { chargesPath } from "@/lib/routes";

export const metadata = pageMetadata({
  locale: "en",
  path: chargesPath,
  title: "Physiotherapy Charges in Lahore: Home Visit Fees | Khidmat Home Care",
  description:
    "What physiotherapy at home costs in Lahore: current fees of verified physios, what changes the price and how you pay. See the fee before you book.",
  bilingual: false,
});

export default function Page() {
  return <ChargesPage />;
}
