import { PageHero } from "@/components/site/blocks";
import { SiteShell } from "@/components/site/SiteShell";
import { en } from "@/content/en";
import { FeedbackForm } from "@/features/testimonials/FeedbackForm";
import { pageMetadata } from "@/lib/metadata";

const path = "/feedback/";

export const metadata = {
  ...pageMetadata({
    locale: "en",
    path,
    title: "Share Your Feedback | Khidmat Home Care",
    description: "Tell us how your physiotherapy at home went. Your feedback helps other families in Lahore.",
    bilingual: false,
  }),
  // A form for patients we send the link to, not a page people search for.
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <SiteShell t={en} path={path} translated={false}>
      <PageHero
        t={en}
        crumbs={[{ label: "Feedback", path }]}
        title="How was your physiotherapy at home?"
        lead="Your words help other families choose with confidence, and they help us do better. It takes a minute."
      />
      <section className="shell py-12 sm:py-16">
        <div className="mx-auto max-w-2xl rounded-[1.75rem] bg-white p-6 ring-1 ring-stone-200/80 sm:p-10">
          <FeedbackForm />
        </div>
      </section>
    </SiteShell>
  );
}
