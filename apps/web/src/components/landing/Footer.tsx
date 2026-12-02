import { Mail, MapPin, Phone } from "lucide-react";
import { serviceIds, type Dictionary } from "@/content/types";
import { site } from "@/config/site";
import { chargesPath, femalePath, findPhysioPath, linkPath, localePath, servicePath } from "@/lib/routes";
import { areaName, areaPath, areas, areasPath } from "@/content/areas";
import { whatsappUrl } from "@/lib/whatsapp";
import { Logo } from "@/components/ui/Logo";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { FacebookIcon, InstagramIcon } from "@/components/ui/SocialIcons";
import { EmergencyNotice } from "./EmergencyNotice";

export function Footer({ t }: { t: Dictionary }) {
  const f = t.footer;
  const year = new Date().getFullYear();
  const link = (path: string) => localePath(t.locale, path);
  const pages = [...t.nav.links.slice(0, 1), { href: findPhysioPath, label: t.nav.find }, { href: chargesPath, label: f.charges }, { href: femalePath, label: f.female }, ...t.nav.links.slice(1), { href: "/for-physiotherapists/", label: t.nav.physios }];
  // Legal pages exist in English only, so they keep the English path from every language.
  const legal = [
    { href: "/terms/", label: f.terms },
    { href: "/privacy/", label: f.privacy },
    { href: "/physio-agreement/", label: f.physioAgreement },
  ];

  return (
    <footer className="bg-stone-950 pt-16 pb-28 text-stone-300 lg:pb-12">
      <div className="shell">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-[1.1fr_0.8fr_0.9fr_0.8fr_1.25fr]">
          <div>
            <Logo href={link("/")} inverted />
            <p className="mt-4 max-w-xs text-stone-400">{f.tagline}</p>
          </div>

          <nav aria-label={t.services.eyebrow}>
            <p className="text-sm font-semibold text-white">{t.nav.links[0]?.label}</p>
            <ul className="mt-4 space-y-2.5">
              {serviceIds.map((id) => (
                <li key={id}>
                  <a href={link(servicePath(id))} className="transition hover:text-white">
                    {t.services.items[id].title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={f.explore}>
            <p className="text-sm font-semibold text-white">{f.explore}</p>
            <ul className="mt-4 space-y-2.5">
              {pages.slice(1).map((page) => (
                <li key={page.href}>
                  <a href={linkPath(t.locale, page.href)} className="transition hover:text-white">
                    {page.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={f.legal}>
            <p className="text-sm font-semibold text-white">{f.legal}</p>
            <ul className="mt-4 space-y-2.5">
              {legal.map((page) => (
                <li key={page.href}>
                  <a href={page.href} hrefLang="en" className="transition hover:text-white">
                    {page.label}
                  </a>
                </li>
              ))}
            </ul>
            {f.englishOnly ? <p className="mt-3 text-xs text-stone-400">{f.englishOnly}</p> : null}
          </nav>

          <div>
            <p className="text-sm font-semibold text-white">{f.contact}</p>
            <ul className="mt-4 space-y-3">
              <li>
                <a
                  href={whatsappUrl(t.hero.whatsappMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 transition hover:text-white"
                >
                  <WhatsAppIcon className="size-5 text-brand-400" />
                  {t.mobileBar.whatsapp}
                </a>
              </li>
              <li>
                <a href={`tel:${site.phone}`} className="inline-flex items-center gap-2.5 transition hover:text-white">
                  <Phone className="size-4.5 text-brand-400" aria-hidden="true" />
                  <span lang="en" dir="ltr" className="font-sans">
                    {site.phoneDisplay}
                  </span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${site.supportEmail}`}
                  className="inline-flex items-center gap-2.5 transition hover:text-white"
                >
                  <Mail className="size-4.5 shrink-0 text-brand-400" aria-hidden="true" />
                  <span lang="en" dir="ltr" className="font-sans text-sm">
                    {site.supportEmail.split("@")[0]}@<wbr />{site.supportEmail.split("@")[1]}
                  </span>
                </a>
              </li>
              <li className="inline-flex items-center gap-2.5">
                <MapPin className="size-4.5 shrink-0 text-brand-400" aria-hidden="true" />
                {f.location}
              </li>
            </ul>
            <ul className="mt-5 flex items-center gap-3">
              {[
                { href: site.social.instagram, label: "Instagram", Icon: InstagramIcon },
                { href: site.social.facebook, label: "Facebook", Icon: FacebookIcon },
              ].map(({ href, label, Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer me"
                    aria-label={`${site.name} on ${label}`}
                    className="flex size-10 items-center justify-center rounded-full bg-white/5 text-stone-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
                  >
                    <Icon className="size-5" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Every page links to every area page, so search engines find and value them. */}
        <nav aria-label={f.areas} className="mt-12 border-t border-white/10 pt-8">
          <a href={link(areasPath)} className="text-sm font-semibold text-white hover:underline">
            {f.areas}
          </a>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {areas.map((area) => (
              <li key={area.slug}>
                <a href={link(areaPath(area.slug))} className="transition hover:text-white">
                  {areaName(area, t.locale)}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-10">
          <EmergencyNotice t={t} tone="dark" />
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-8 text-sm text-stone-400 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <span lang="en">{year}</span> {f.rights}
          </p>
          <p>{f.disclaimer}</p>
        </div>
      </div>
    </footer>
  );
}
