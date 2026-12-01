import { MapPin, Search } from "lucide-react";
import { en } from "@/content/en";
import { serviceIds } from "@/content/types";
import { areaFaqs, areaPath, areas, areasPath, type Area } from "@/content/areas";
import { site } from "@/config/site";
import { findPhysioPath, servicePath } from "@/lib/routes";
import { buttonClasses } from "@/components/ui/button";
import { BookSection } from "@/components/landing/BookSection";
import { Faq } from "@/components/landing/Faq";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Services } from "@/components/landing/Services";
import { ContactButtons, JsonLd, PageHero } from "@/components/site/blocks";
import { SiteShell } from "@/components/site/SiteShell";

// Area pages are in English only for now, like the physiotherapist directory.
const t = en;
const areasCrumb = { label: "Areas we cover", path: areasPath };

function AreaLinks({ areas: list, title }: { areas: Area[]; title: string }) {
  return (
    <section className="shell py-14 sm:py-20" aria-labelledby="area-links-title">
      <h2 id="area-links-title" className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
        {title}
      </h2>
      <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((area) => (
          <li key={area.slug}>
            <a
              href={areaPath(area.slug)}
              className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-stone-800 ring-1 ring-stone-200 transition hover:text-brand-800 hover:ring-brand-300"
            >
              <MapPin className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
              {area.name}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AreasIndexPage() {
  return (
    <SiteShell t={t} path={areasPath} translated={false}>
      <PageHero
        t={t}
        crumbs={[areasCrumb]}
        eyebrow="Home physiotherapy across Lahore"
        title="Physiotherapists who visit your area of Lahore"
        lead="Verified physiotherapists come to homes all over Lahore. Choose your area to see what we treat there, or send a request and a physiotherapist near you will confirm."
      >
        <ContactButtons t={t} />
      </PageHero>
      <AreaLinks areas={areas} title="Choose your area" />
      <p className="shell -mt-8 pb-14 text-stone-600">
        Area not listed? We may still cover it.{" "}
        <a href="/contact/" className="font-medium text-brand-700 hover:underline">
          Message us
        </a>{" "}
        and we&apos;ll check.
      </p>
      <HowItWorks t={t} more />
      <BookSection t={t} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Areas of Lahore where Khidmat Home Care physiotherapists visit",
          itemListElement: areas.map((area, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: `${area.name}, Lahore`,
            url: `${site.url}${areaPath(area.slug)}`,
          })),
        }}
      />
    </SiteShell>
  );
}

export function AreaDetailPage({ area }: { area: Area }) {
  const path = areaPath(area.slug);
  const message = `Assalam o Alaikum, I need a physiotherapist at home in ${area.name}, Lahore.`;
  const others = areas.filter((item) => item.slug !== area.slug);

  return (
    <SiteShell t={t} path={path} translated={false}>
      <PageHero
        t={t}
        crumbs={[areasCrumb, { label: area.name, path }]}
        eyebrow={`${area.name}, Lahore`}
        title={`Physiotherapist at home in ${area.name}, Lahore`}
        lead={`A verified physiotherapist visits you at home in ${area.name} for recovery after surgery, stroke rehab, back and knee pain, elderly care and sports injuries. You see the price before you confirm, and you can ask for a female physio.`}
      >
        <ContactButtons t={t} message={message} />
      </PageHero>

      <section className="shell py-14 sm:py-20">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-[1.75rem] bg-white p-7 ring-1 ring-stone-200/80 sm:p-9">
            <h2 className="text-2xl font-semibold text-stone-900">Home visits in {area.name}</h2>
            <p className="mt-3 text-stone-600">
              Patients in {area.name} don&apos;t need to travel to a clinic. Your physiotherapist brings what the session
              needs and treats you at home, then records your progress after every visit so your family can follow it.
            </p>
            {area.localities.length ? (
              <>
                <h3 className="mt-6 font-semibold text-stone-900">Including</h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {area.localities.map((place) => (
                    <li key={place} className="rounded-full bg-brand-50 px-3.5 py-1.5 text-sm text-brand-900">
                      {place}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
          <div className="rounded-[1.75rem] bg-white p-7 ring-1 ring-stone-200/80 sm:p-9">
            <h2 className="text-2xl font-semibold text-stone-900">What we treat in {area.name}</h2>
            <ul className="mt-4 space-y-2.5">
              {serviceIds.map((id) => (
                <li key={id}>
                  <a href={servicePath(id)} className="font-medium text-brand-700 hover:underline">
                    {t.services.items[id].title}
                  </a>
                  <span className="text-stone-600"> at home in {area.name}</span>
                </li>
              ))}
            </ul>
            <a href={findPhysioPath} className={`${buttonClasses("secondary", "md")} mt-6`}>
              <Search className="size-4" aria-hidden="true" />
              Compare physiotherapists
            </a>
          </div>
        </div>
      </section>

      <HowItWorks t={t} more />
      <Services t={t} title={`Physiotherapy services in ${area.name}`} />
      <Faq
        t={t}
        items={areaFaqs(area)}
        eyebrow={`${area.name}, Lahore`}
        title={`Questions from families in ${area.name}`}
        schema
        whatsappMessage={message}
      />
      <BookSection t={t} />
      <AreaLinks areas={others} title="Other areas of Lahore we cover" />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: `Physiotherapy at home in ${area.name}, Lahore`,
          serviceType: "Home physiotherapy",
          category: "Physiotherapy",
          url: `${site.url}${path}`,
          provider: { "@id": `${site.url}/#organization` },
          areaServed: {
            "@type": "Place",
            name: `${area.name}, Lahore`,
            containedInPlace: { "@type": "City", name: "Lahore" },
          },
        }}
      />
    </SiteShell>
  );
}
