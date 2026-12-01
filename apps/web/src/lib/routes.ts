import { serviceIds, type Locale } from "@/content/types";
import { areaPath, areas, areasPath } from "@/content/areas";

/** Adds the language prefix: "/services/" stays as is in English and becomes "/ur/services/". */
export function localePath(locale: Locale, path: string) {
  return locale === "en" ? path : `/ur${path}`;
}

export function servicePath(id: string) {
  return `/services/${id}/`;
}

// Public pages that exist in both languages, in the order they appear in the sitemap.
export const bilingualPaths = [
  "/",
  "/services/",
  ...serviceIds.map(servicePath),
  "/how-it-works/",
  "/for-physiotherapists/",
  "/faq/",
  "/about/",
  "/contact/",
];

// The physiotherapist directory, where patients compare and book. English only, like booking.
export const findPhysioPath = "/physiotherapists/";

// One page per area of Lahore, so searches like "physiotherapist in DHA Lahore" find a page about it.
export const areaPaths = [areasPath, ...areas.map((area) => areaPath(area.slug))];

// Legal pages, the directory and the area pages are in English only for now.
export const englishOnlyPaths = [findPhysioPath, ...areaPaths, "/terms/", "/privacy/", "/physio-agreement/"];

/** Links to English-only pages keep their English address from the Urdu site. */
export function linkPath(locale: Locale, path: string) {
  return path === findPhysioPath || path.startsWith(areasPath) ? path : localePath(locale, path);
}
