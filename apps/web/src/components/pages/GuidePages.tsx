import type { ReactNode } from "react";
import { CheckCircle2, MapPin, Search } from "lucide-react";
import { en } from "@/content/en";
import { serviceIds } from "@/content/types";
import { areaPath, areas, areasPath } from "@/content/areas";
import { chargesPath, femalePath, findPhysioPath, servicePath } from "@/lib/routes";
import { buttonClasses } from "@/components/ui/button";
import { BookSection } from "@/components/landing/BookSection";
import { Faq } from "@/components/landing/Faq";
import { ContactButtons, PageHero } from "@/components/site/blocks";
import { SiteShell } from "@/components/site/SiteShell";
import { LiveFeeRange, LivePhysioList } from "@/features/public/LiveDirectory";

// Pages written for one search each ("physiotherapy charges in Lahore", "female physiotherapist
// Lahore"). English only for now, like the directory they draw their live figures from.
const t = en;

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-[1.75rem] bg-white p-7 ring-1 ring-stone-200/80 sm:p-9">
      <h2 className="text-2xl font-semibold text-stone-900">{title}</h2>
      <div className="mt-3 space-y-3 text-stone-600">{children}</div>
    </div>
  );
}

function Points({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function AreaChips({ title }: { title: string }) {
  return (
    <section className="shell py-14 sm:py-20" aria-labelledby="guide-areas-title">
      <h2 id="guide-areas-title" className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
        {title}
      </h2>
      <ul className="mt-6 flex flex-wrap gap-2">
        {areas.map((area) => (
          <li key={area.slug}>
            <a
              href={areaPath(area.slug)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm text-stone-800 ring-1 ring-stone-200 transition hover:text-brand-800 hover:ring-brand-300"
            >
              <MapPin className="size-3.5 text-brand-600" aria-hidden="true" />
              {area.name}
            </a>
          </li>
        ))}
      </ul>
      <a href={areasPath} className="mt-5 inline-block font-medium text-brand-700 hover:underline">
        All areas we cover
      </a>
    </section>
  );
}

const chargesFaqs = [
  {
    q: "How much does physiotherapy at home cost in Lahore?",
    a: "On Khidmat Home Care, each verified physiotherapist sets their own fee per session, and it is shown on their profile. The current range is shown at the top of this page. You see the price before you confirm.",
  },
  {
    q: "Is a home visit more expensive than a clinic?",
    a: "You pay the physiotherapist's session fee shown on their profile. There's no travel time or parking for you, which matters most after surgery, a stroke or for elderly parents.",
  },
  {
    q: "How do I pay?",
    a: "For now, you pay in cash at the visit. Online payment is coming later.",
  },
  {
    q: "How many sessions will I need?",
    a: "It depends on the problem and how you respond. Your physiotherapist assesses you on the first visit and tells you what they expect, and you can stop at any time.",
  },
  {
    q: "Can I see the price before the physiotherapist comes?",
    a: "Yes. The fee is on every physiotherapist's profile, and we confirm it before you book, so there's no bargaining at the door.",
  },
];

export function ChargesPage() {
  return (
    <SiteShell t={t} path={chargesPath} translated={false}>
      <PageHero
        t={t}
        crumbs={[{ label: "Physiotherapy charges", path: chargesPath }]}
        eyebrow="Prices in Lahore"
        title="Physiotherapy charges at home in Lahore"
        lead="What a home physiotherapy session costs, what changes the price and how you pay. Every fee is shown before you book, so there's no bargaining at the door."
      >
        <ContactButtons t={t} message="Assalam o Alaikum, I'd like to know the fee for physiotherapy at home." />
      </PageHero>

      <section className="shell py-14 sm:py-20">
        <LiveFeeRange />
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card title="What decides the fee">
            <p>Each verified physiotherapist sets their own fee per session. It usually reflects:</p>
            <Points
              items={[
                "Their qualification and years of experience",
                "How long the session is (30, 45 or 60 minutes)",
                "Whether it is a home visit or, where offered, a clinic visit",
              ]}
            />
          </Card>
          <Card title="How paying works">
            <Points
              items={[
                "The fee is on the physiotherapist's profile before you book",
                "We confirm the price before the first visit",
                "You pay in cash at the visit",
                "No bargaining at the door",
              ]}
            />
            <a href={findPhysioPath} className={`${buttonClasses("secondary", "md")} mt-3`}>
              <Search className="size-4" aria-hidden="true" />
              Compare physiotherapists and fees
            </a>
          </Card>
        </div>
        <div className="mt-6">
          <Card title="Treatments we offer at home">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {serviceIds.map((id) => (
                <li key={id}>
                  <a href={servicePath(id)} className="font-medium text-brand-700 hover:underline">
                    {t.services.items[id].title}
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      <Faq t={t} items={chargesFaqs} eyebrow="Prices" title="Questions about physiotherapy charges" schema />
      <BookSection t={t} />
      <AreaChips title="Home visits across Lahore" />
    </SiteShell>
  );
}

const femaleMessage = "Assalam o Alaikum, I need a female physiotherapist at home in Lahore.";

const femaleFaqs = [
  {
    q: "Can I ask for a female physiotherapist at home in Lahore?",
    a: "Yes. Choose “Female” when you book, or tell us on WhatsApp, and we'll send a female physiotherapist.",
  },
  {
    q: "Can a female physiotherapist visit my mother?",
    a: "Yes. Many families ask for a female physio for their mother or grandmother. Book for her, choose a female physio, and you'll get an update after every session.",
  },
  {
    q: "Are your female physiotherapists verified?",
    a: "Yes. We meet every physiotherapist in person and check their degree and CNIC before they can take patients.",
  },
  {
    q: "What if no female physiotherapist is free at my time?",
    a: "Send a request with your area and a few times that suit you. Physiotherapists who cover your area are told straight away, and we'll let you know if we need another time.",
  },
];

export function FemalePhysioPage() {
  return (
    <SiteShell t={t} path={femalePath} translated={false}>
      <PageHero
        t={t}
        crumbs={[{ label: "Female physiotherapist", path: femalePath }]}
        eyebrow="Female physio on request"
        title="Female physiotherapist at home in Lahore"
        lead="Many families prefer a female physiotherapist, especially for mothers, grandmothers and women recovering after surgery. Choose a female physio when you book and she visits you at home."
      >
        <ContactButtons t={t} message={femaleMessage} />
      </PageHero>

      <section className="shell py-14 sm:py-20" aria-labelledby="female-list-title">
        <h2 id="female-list-title" className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
          Verified female physiotherapists
        </h2>
        <p className="mt-2 max-w-2xl text-stone-600">
          See their experience, fee and free times, then pick a slot. Every one has been checked by our team.
        </p>
        <div className="mt-8" aria-live="polite">
          <LivePhysioList gender="FEMALE" />
        </div>
      </section>

      <section className="shell pb-14 sm:pb-20">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card title="How to book a female physio">
            <Points
              items={[
                "Pick a female physiotherapist above, or message us on WhatsApp",
                "Tell us your area, the problem and a time that suits you",
                "See the price and confirm before she comes",
                "She treats you at home and records progress after every visit",
              ]}
            />
          </Card>
          <Card title="What she can help with">
            <ul className="space-y-2.5">
              {serviceIds.map((id) => (
                <li key={id}>
                  <a href={servicePath(id)} className="font-medium text-brand-700 hover:underline">
                    {t.services.items[id].title}
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      <Faq
        t={t}
        items={femaleFaqs}
        eyebrow="Female physio"
        title="Questions about female physiotherapists"
        schema
        whatsappMessage={femaleMessage}
      />
      <BookSection t={t} />
      <AreaChips title="Female physiotherapists across Lahore" />
    </SiteShell>
  );
}
