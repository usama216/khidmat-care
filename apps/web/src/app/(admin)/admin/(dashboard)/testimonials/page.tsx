import type { Metadata } from "next";
import { TestimonialsPage } from "@/features/admin/TestimonialsPage";

export const metadata: Metadata = { title: "Testimonials" };

export default function Page() {
  return <TestimonialsPage />;
}
