import { MapPin, Search } from "lucide-react";
import { serviceIds, type Dictionary } from "@/content/types";
import { areaCopy, areaFaqs, areaName, areaPath, areas, areasPath, type Area } from "@/content/areas";
import { site } from "@/config/site";
import { findPhysioPath, localePath, servicePath } from "@/lib/routes";
import { buttonClasses } from "@/components/ui/button";
import { BookSection } from "@/components/landing/BookSection";
import { Faq } from "@/components/landing/Faq";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Services } from "@/components/landing/Services";
import { ContactButtons, JsonLd, PageHero } from "@/components/site/blocks";
import { SiteShell } from "@/components/site/SiteShell";

function AreaLinks({ t, areas: list, title }: { t: Dictionary; areas: Area[]; title: string }) {
  return (
    <section className="shell py-14 sm:py-20" aria-labelledby="area-links-title">
      <h2 id="area-links-title" className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
        {title}
      </h2>
      <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((area) => (
          <li key={area.slug}>
            <a
              href={localePath(t.locale, areaPath(area.slug))}
              className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-stone-800 ring-1 ring-stone-200 transition hover:text-brand-800 hover:ring-brand-300"
            >
              <MapPin className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
              {areaName(area, t.locale)}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AreasIndexPage({ t }: { t: Dictionary }) {
  const c = areaCopy[t.locale];
  return (
    <SiteShell t={t} path={areasPath}>
      <PageHero t={t} crumbs={[{ label: c.crumb, path: areasPath }]} eyebrow={c.index.eyebrow} title={c.index.title} lead={c.index.lead}>
        <ContactButtons t={t} />
      </PageHero>
      <AreaLinks t={t} areas={areas} title={c.index.choose} />
      <p className="shell -mt-8 pb-14 text-stone-600">
        {c.index.notListed}{" "}
        <a href={localePath(t.locale, "/contact/")} className="font-medium text-brand-700 hover:underline">
          {c.index.messageUs}
        </a>{" "}
        {c.index.check}
      </p>
      <HowItWorks t={t} more />
      <BookSection t={t} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: c.index.listName,
          itemListElement: areas.map((area, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: `${areaName(area, t.locale)}, Lahore`,
            url: `${site.url}${localePath(t.locale, areaPath(area.slug))}`,
          })),
        }}
      />
    </SiteShell>
  );
}

export function AreaDetailPage({ t, area }: { t: Dictionary; area: Area }) {
  const c = areaCopy[t.locale];
  const name = areaName(area, t.locale);
  const path = areaPath(area.slug);
  const message = c.whatsapp(name);
  const others = areas.filter((item) => item.slug !== area.slug);

  return (
    <SiteShell t={t} path={path}>
      <PageHero
        t={t}
        crumbs={[
          { label: c.crumb, path: areasPath },
          { label: name, path },
        ]}
        eyebrow={c.eyebrow(name)}
        title={c.title(name)}
        lead={c.lead(name)}
      >
        <ContactButtons t={t} message={message} />
      </PageHero>

      <section className="shell py-14 sm:py-20">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-[1.75rem] bg-white p-7 ring-1 ring-stone-200/80 sm:p-9">
            <h2 className="text-2xl font-semibold text-stone-900">{c.visitsTitle(name)}</h2>
            <p className="mt-3 text-stone-600">{c.visitsText(name)}</p>
            {area.localities.length ? (
              <>
                <h3 className="mt-6 font-semibold text-stone-900">{c.including}</h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {area.localities.map((place) => (
                    <li key={place} lang="en" className="rounded-full bg-brand-50 px-3.5 py-1.5 font-sans text-sm text-brand-900">
                      {place}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
          <div className="rounded-[1.75rem] bg-white p-7 ring-1 ring-stone-200/80 sm:p-9">
            <h2 className="text-2xl font-semibold text-stone-900">{c.treatTitle(name)}</h2>
            <ul className="mt-4 space-y-2.5">
              {serviceIds.map((id) => (
                <li key={id}>
                  <a href={localePath(t.locale, servicePath(id))} className="font-medium text-brand-700 hover:underline">
                    {t.services.items[id].title}
                  </a>
                  <span className="text-stone-600">{c.treatSuffix(name)}</span>
                </li>
              ))}
            </ul>
            {/* The directory is in English only. */}
            <a href={findPhysioPath} hrefLang="en" className={`${buttonClasses("secondary", "md")} mt-6`}>
              <Search className="size-4" aria-hidden="true" />
              {c.compare}
            </a>
          </div>
        </div>
      </section>

      <HowItWorks t={t} more />
      <Services t={t} title={c.servicesTitle(name)} />
      <Faq
        t={t}
        items={areaFaqs(area, t.locale)}
        eyebrow={c.eyebrow(name)}
        title={c.faqTitle(name)}
        schema
        whatsappMessage={message}
      />
      <BookSection t={t} />
      <AreaLinks t={t} areas={others} title={c.others} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: c.serviceName(name),
          serviceType: "Home physiotherapy",
          category: "Physiotherapy",
          url: `${site.url}${localePath(t.locale, path)}`,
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
