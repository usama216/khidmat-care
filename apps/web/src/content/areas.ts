import { lahoreAreas } from "@/config/site";
import type { Locale } from "./types";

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

// The same Urdu names the booking form uses.
const urduNames: Record<string, string> = {
  "Allama Iqbal Town": "علامہ اقبال ٹاؤن",
  Askari: "عسکری",
  "Bahria Town": "بحریہ ٹاؤن",
  Cantt: "کینٹ",
  DHA: "ڈی ایچ اے",
  "EME Society": "ای ایم ای سوسائٹی",
  "Faisal Town": "فیصل ٹاؤن",
  "Garden Town": "گارڈن ٹاؤن",
  Gulberg: "گلبرگ",
  "Gulshan-e-Ravi": "گلشن راوی",
  "Johar Town": "جوہر ٹاؤن",
  "Lake City": "لیک سٹی",
  "Model Town": "ماڈل ٹاؤن",
  Samanabad: "سمن آباد",
  Shadman: "شادمان",
  Township: "ٹاؤن شپ",
  Valencia: "ویلینشیا",
  "Wapda Town": "واپڈا ٹاؤن",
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

export type Area = { name: string; nameUrdu: string; slug: string; localities: string[] };

export const areas: Area[] = lahoreAreas.map((name) => ({
  name,
  nameUrdu: urduNames[name] ?? name,
  slug: areaSlug(name),
  localities: localities[name] ?? [],
}));

export function findArea(slug: string) {
  return areas.find((area) => area.slug === slug);
}

export function areaName(area: Area, locale: Locale) {
  return locale === "ur" ? area.nameUrdu : area.name;
}

/** The wording of the area pages in each language. */
export const areaCopy = {
  en: {
    crumb: "Areas we cover",
    index: {
      metaTitle: "Home Physiotherapy Areas in Lahore | Khidmat Home Care",
      metaDescription:
        "Physiotherapists visit homes across Lahore: DHA, Gulberg, Johar Town, Model Town, Bahria Town, Cantt and more. Find your area and book a home visit.",
      eyebrow: "Home physiotherapy across Lahore",
      title: "Physiotherapists who visit your area of Lahore",
      lead: "Verified physiotherapists come to homes all over Lahore. Choose your area to see what we treat there, or send a request and a physiotherapist near you will confirm.",
      choose: "Choose your area",
      notListed: "Area not listed? We may still cover it.",
      messageUs: "Message us",
      check: "and we'll check.",
      listName: "Areas of Lahore where Khidmat Home Care physiotherapists visit",
    },
    metaTitle: (name: string) => `Physiotherapist at Home in ${name}, Lahore | Khidmat Home Care`,
    metaDescription: (name: string) =>
      `Verified physios visit homes in ${name}, Lahore for rehab after surgery, stroke, back and knee pain and elderly care. Price before you book.`,
    eyebrow: (name: string) => `${name}, Lahore`,
    title: (name: string) => `Physiotherapist at home in ${name}, Lahore`,
    lead: (name: string) =>
      `A verified physiotherapist visits you at home in ${name} for recovery after surgery, stroke rehab, back and knee pain, elderly care and sports injuries. You see the price before you confirm, and you can ask for a female physio.`,
    whatsapp: (name: string) => `Assalam o Alaikum, I need a physiotherapist at home in ${name}, Lahore.`,
    visitsTitle: (name: string) => `Home visits in ${name}`,
    visitsText: (name: string) =>
      `Patients in ${name} don't need to travel to a clinic. Your physiotherapist brings what the session needs and treats you at home, then records your progress after every visit so your family can follow it.`,
    including: "Including",
    treatTitle: (name: string) => `What we treat in ${name}`,
    treatSuffix: (name: string) => ` at home in ${name}`,
    compare: "Compare physiotherapists",
    servicesTitle: (name: string) => `Physiotherapy services in ${name}`,
    faqTitle: (name: string) => `Questions from families in ${name}`,
    others: "Other areas of Lahore we cover",
    serviceName: (name: string) => `Physiotherapy at home in ${name}, Lahore`,
  },
  ur: {
    crumb: "ہمارے علاقے",
    index: {
      metaTitle: "لاہور میں گھر پر فزیوتھراپی کے علاقے | خدمت ہوم کیئر",
      metaDescription:
        "فزیوتھراپسٹ پورے لاہور میں گھر آتے ہیں: ڈی ایچ اے، گلبرگ، جوہر ٹاؤن، ماڈل ٹاؤن، بحریہ ٹاؤن، کینٹ اور دوسرے علاقے۔ اپنا علاقہ چنیں اور گھر پر وزٹ بُک کریں۔",
      eyebrow: "پورے لاہور میں گھر پر فزیوتھراپی",
      title: "لاہور میں آپ کے علاقے میں آنے والے فزیوتھراپسٹ",
      lead: "تصدیق شدہ فزیوتھراپسٹ پورے لاہور میں گھروں پر آتے ہیں۔ اپنا علاقہ چنیں اور دیکھیں ہم وہاں کن مسائل کا علاج کرتے ہیں، یا درخواست بھیجیں اور آپ کے قریب کا فزیوتھراپسٹ تصدیق کرے گا۔",
      choose: "اپنا علاقہ چنیں",
      notListed: "آپ کا علاقہ فہرست میں نہیں؟ ہو سکتا ہے ہم وہاں بھی آتے ہوں۔",
      messageUs: "ہمیں پیغام بھیجیں",
      check: "ہم معلوم کر کے بتائیں گے۔",
      listName: "لاہور کے وہ علاقے جہاں خدمت ہوم کیئر کے فزیوتھراپسٹ آتے ہیں",
    },
    metaTitle: (name: string) => `${name}، لاہور میں گھر پر فزیوتھراپسٹ | خدمت ہوم کیئر`,
    metaDescription: (name: string) =>
      `${name}، لاہور میں تصدیق شدہ فزیوتھراپسٹ گھر آتے ہیں: سرجری کے بعد بحالی، فالج، کمر اور گھٹنے کا درد، بزرگوں کی دیکھ بھال۔ پہلے قیمت معلوم۔`,
    eyebrow: (name: string) => `${name}، لاہور`,
    title: (name: string) => `${name}، لاہور میں گھر پر فزیوتھراپسٹ`,
    lead: (name: string) =>
      `${name} میں تصدیق شدہ فزیوتھراپسٹ آپ کے گھر آتا ہے: سرجری کے بعد بحالی، فالج کے بعد بحالی، کمر اور گھٹنے کا درد، بزرگوں کی دیکھ بھال اور کھیل کی چوٹیں۔ تصدیق سے پہلے قیمت معلوم ہوتی ہے، اور آپ خاتون فزیوتھراپسٹ مانگ سکتے ہیں۔`,
    whatsapp: (name: string) => `السلام علیکم، مجھے ${name}، لاہور میں گھر پر فزیوتھراپسٹ چاہیے۔`,
    visitsTitle: (name: string) => `${name} میں گھر پر وزٹ`,
    visitsText: (name: string) =>
      `${name} کے مریضوں کو کلینک جانے کی ضرورت نہیں۔ فزیوتھراپسٹ سیشن کا ضروری سامان ساتھ لاتا ہے اور گھر پر علاج کرتا ہے، پھر ہر وزٹ کے بعد پیش رفت لکھتا ہے تاکہ گھر والے بھی دیکھ سکیں۔`,
    including: "ان جگہوں سمیت",
    treatTitle: (name: string) => `${name} میں ہم کن مسائل کا علاج کرتے ہیں`,
    treatSuffix: (name: string) => ` (${name} میں گھر پر)`,
    compare: "فزیوتھراپسٹ کا موازنہ کریں",
    servicesTitle: (name: string) => `${name} میں فزیوتھراپی کی خدمات`,
    faqTitle: (name: string) => `${name} کے گھرانوں کے سوالات`,
    others: "لاہور کے دوسرے علاقے جہاں ہم آتے ہیں",
    serviceName: (name: string) => `${name}، لاہور میں گھر پر فزیوتھراپی`,
  },
} as const;

/** Questions patients from one area ask, answered in the same words as the rest of the site. */
export function areaFaqs(area: Area, locale: Locale = "en") {
  const places = area.localities.slice(0, 3).join(", ");
  if (locale === "ur") {
    const name = area.nameUrdu;
    return [
      {
        q: `کیا آپ ${name}، لاہور میں فزیوتھراپسٹ بھیجتے ہیں؟`,
        a: `جی ہاں۔ تصدیق شدہ فزیوتھراپسٹ ${name}${places ? ` (${places})` : ""} میں گھروں پر آتے ہیں۔ اپنا علاقہ اور پسند کا وقت بھیجیں، ${name} میں آنے والا فزیوتھراپسٹ تصدیق کرے گا۔`,
      },
      {
        q: `${name} میں گھر پر فزیوتھراپی کتنے کی ہے؟`,
        a: "ہر فزیوتھراپسٹ فی سیشن اپنی فیس رکھتا ہے جو اس کی پروفائل پر لکھی ہوتی ہے۔ تصدیق سے پہلے آپ قیمت دیکھ لیتے ہیں، اور ادائیگی وزٹ پر نقد ہوتی ہے۔",
      },
      {
        q: `کیا ${name} میں خاتون فزیوتھراپسٹ آ سکتی ہے؟`,
        a: "جی ہاں۔ بُکنگ کرتے وقت خاتون فزیوتھراپسٹ چنیں، ہم خاتون فزیوتھراپسٹ ہی بھیجیں گے۔",
      },
      {
        q: "فزیوتھراپسٹ کتنی جلدی آ سکتا ہے؟",
        a: "فزیوتھراپسٹ کے کیلنڈر سے کوئی خالی وقت چنیں، یا اپنے پسند کے دن اور وقت کے ساتھ درخواست بھیجیں۔ آپ کے علاقے کے فزیوتھراپسٹس کو فوراً اطلاع ملتی ہے، اور جو پہلے فارغ ہو وہ وزٹ کی تصدیق کرتا ہے۔",
      },
    ];
  }
  const name = area.name;
  return [
    {
      q: `Do you send physiotherapists to ${name}, Lahore?`,
      a: `Yes. Verified physiotherapists visit homes in ${name}${places ? `, including ${places}` : ""}. Send a request with your area and preferred time, and a physiotherapist who covers ${name} will confirm.`,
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
