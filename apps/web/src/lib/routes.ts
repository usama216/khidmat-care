import { serviceIds, type Locale } from "@/content/types";
import { areaPath, areas, areasPath } from "@/content/areas";

/** Adds the language prefix: "/services/" stays as is in English and becomes "/ur/services/". */
export function localePath(locale: Locale, path: string) {
  return locale === "en" ? path : `/ur${path}`;
}

export function servicePath(id: string) {
  return `/services/${id}/`;
}

// One page per area of Lahore, so searches like "physiotherapist in DHA Lahore" find a page about it.
function areaPaths() {
  return [areasPath, ...areas.map((area) => areaPath(area.slug))];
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
  ...areaPaths(),
];

// The physiotherapist directory, where patients compare and book. English only, like booking.
export const findPhysioPath = "/physiotherapists/";

// Pages written for one search each, with live figures from the directory.
export const chargesPath = "/physiotherapy-charges-lahore/";
export const femalePath = "/female-physiotherapist-lahore/";

// Legal pages, the directory and the search pages above are in English only for now.
export const englishOnlyPaths = [findPhysioPath, chargesPath, femalePath, "/terms/", "/privacy/", "/physio-agreement/"];

/** Links to English-only pages keep their English address from the Urdu site. */
export function linkPath(locale: Locale, path: string) {
  return [findPhysioPath, chargesPath, femalePath].includes(path) ? path : localePath(locale, path);
}
