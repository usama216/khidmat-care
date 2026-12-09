import type { Metadata } from "next";
import { UnfinishedSignupsPage } from "@/features/admin/UnfinishedSignupsPage";

export const metadata: Metadata = { title: "Unfinished sign-ups" };

export default function Page() {
  return <UnfinishedSignupsPage />;
}
