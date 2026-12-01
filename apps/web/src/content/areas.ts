import { lahoreAreas } from "@/config/site";

// Well-known parts of each area, shown on its page so patients (and Google) can see the
// neighbourhood is covered. Only list places you are sure belong to the area.
const localities: Record<string, string[]> = {
  "Allama Iqbal Town": [
    "Karim Block",
    "Kashmir Block",
    "Nishtar Block",
    "Hunza Block",
    "Raza Block",
    "Sikandar Block",
    "Neelam Block",
    "Gulshan Block",
  ],
  Askari: ["Askari 9", "Askari 10", "Askari 11"],
  "Bahria Town": ["Sector A", "Sector B", "Sector C", "Sector D", "Sector E", "Sector F", "Safari Villas", "Bahria Orchard"],
  Cantt: ["Saddar", "Walton", "Sarwar Road", "Cavalry Ground"],
  DHA: ["Phase 1", "Phase 2", "Phase 3", "Phase 4", "Phase 5", "Phase 6", "Phase 7", "Phase 8", "Phase 9", "DHA Rahbar"],
  "Garden Town": ["Abu Bakar Block", "Umar Block", "Usman Block", "Ali Block"],
  Gulberg: ["Gulberg I", "Gulberg II", "Gulberg III", "Gulberg IV", "Gulberg V", "MM Alam Road", "Main Boulevard"],
  "Johar Town": ["Phase 1", "Phase 2", "Expo Centre area", "Emporium Mall area"],
  "Model Town": ["Model Town blocks A to Q", "Model Town Extension", "Model Town Link Road"],
  Shadman: ["Shadman 1", "Shadman 2", "Jail Road"],
  "Wapda Town": ["Phase 1", "Phase 2"],
};

export function areaSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const areasPath = "/areas/";

export function areaPath(slug: string) {
  return `${areasPath}${slug}/`;
}

export type Area = { name: string; slug: string; localities: string[] };

export const areas: Area[] = lahoreAreas.map((name) => ({
  name,
  slug: areaSlug(name),
  localities: localities[name] ?? [],
}));

export function findArea(slug: string) {
  return areas.find((area) => area.slug === slug);
}

/** Questions patients from one area ask, answered in the same words as the rest of the site. */
export function areaFaqs(area: Area) {
  const name = area.name;
  return [
    {
      q: `Do you send physiotherapists to ${name}, Lahore?`,
      a: `Yes. Verified physiotherapists visit homes in ${name}${
        area.localities.length ? `, including ${area.localities.slice(0, 3).join(", ")}` : ""
      }. Send a request with your area and preferred time, and a physiotherapist who covers ${name} will confirm.`,
    },
    {
      q: `How much does physiotherapy at home cost in ${name}?`,
      a: "Each physiotherapist sets a fee per session, shown on their profile. You see the price before you confirm, and you pay in cash at the visit.",
    },
    {
      q: `Can a female physiotherapist visit us in ${name}?`,
      a: "Yes. Choose a female physio when you book, and we'll send a female physiotherapist.",
    },
    {
      q: "How soon can a physiotherapist come?",
      a: "Pick a free slot from a physiotherapist's calendar, or send a request with your preferred day and time. Physiotherapists who cover your area are told straight away, and the first one free confirms the visit.",
    },
  ];
}
