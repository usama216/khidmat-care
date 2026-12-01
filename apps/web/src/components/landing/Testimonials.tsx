"use client";

import { useEffect, useState } from "react";
import { MessageSquareHeart, Quote } from "lucide-react";
import type { Dictionary } from "@/content/types";
import { cn } from "@/lib/cn";
import { buttonClasses } from "@/components/ui/button";
import { Stars } from "@/features/testimonials/Stars";
import { fetchPublishedTestimonials, type PublicTestimonial } from "@/features/testimonials/api";

const SHOWN = 6;

// Patients write in English or Urdu. Marking the language picks the right font on both sites.
const textLang = (text: string) =>
  /[؀-ۿ]/.test(text) ? { lang: "ur", dir: "rtl" } : { lang: "en", dir: "ltr", className: "font-sans" };

/**
 * Feedback patients agreed to share, loaded from the API so new testimonials appear without a
 * deploy. Shows nothing until there is at least one, so the page never has an empty section.
 * It skips the scroll-reveal animation because it renders after the page has loaded.
 */
export function Testimonials({ t }: { t: Dictionary }) {
  const s = t.testimonials;
  const [items, setItems] = useState<PublicTestimonial[]>([]);

  useEffect(() => {
    let active = true;
    fetchPublishedTestimonials(SHOWN)
      .then((rows) => active && setItems(rows))
      .catch(() => undefined); // The rest of the page matters more than this section.
    return () => {
      active = false;
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <section aria-labelledby="testimonials-title" className="py-24 sm:py-28">
      <div className="shell">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-sm font-semibold tracking-wide text-brand-700 uppercase ur:normal-case ur:tracking-normal">
              <span className="h-px w-6 bg-brand-600/50" aria-hidden="true" />
              {s.eyebrow}
            </p>
            <h2
              id="testimonials-title"
              className="mt-4 text-3xl font-semibold tracking-[-0.02em] text-balance text-stone-900 sm:text-[2.6rem] sm:leading-[1.1] ur:leading-[1.5]"
            >
              {s.title}
            </h2>
            <p className="mt-4 text-lg text-stone-600">{s.subtitle}</p>
          </div>
          <a href="/feedback/" hrefLang="en" className={buttonClasses("secondary", "md", "shrink-0")}>
            <MessageSquareHeart className="size-4.5" aria-hidden="true" />
            {s.share}
          </a>
        </div>

        <ul className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.id} className="flex">
              <figure className="flex w-full flex-col rounded-[1.75rem] bg-white p-7 ring-1 ring-stone-200/80">
                <div className="flex items-center justify-between">
                  <Stars rating={item.rating} />
                  <Quote className="size-7 text-brand-100 rtl:-scale-x-100" aria-hidden="true" />
                </div>
                <blockquote
                  lang={textLang(item.quote).lang}
                  dir={textLang(item.quote).dir}
                  className={cn("mt-4 flex-1 leading-relaxed text-stone-700", textLang(item.quote).className)}
                >
                  {item.quote}
                </blockquote>
                <figcaption className="mt-6 border-t border-stone-100 pt-4">
                  <p
                    lang={textLang(item.name).lang}
                    dir={textLang(item.name).dir}
                    className={cn("font-semibold text-stone-900 rtl:text-right", textLang(item.name).className)}
                  >
                    {item.name}
                  </p>
                  {item.area || item.service ? (
                    <p lang="en" dir="ltr" className="font-sans text-sm text-stone-500 rtl:text-right">
                      {[item.service, item.area].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                  {item.source === "PHONE" || item.source === "IN_PERSON" ? (
                    <p className="mt-1 text-xs text-stone-400">{item.source === "PHONE" ? s.viaCall : s.viaInPerson}</p>
                  ) : null}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
