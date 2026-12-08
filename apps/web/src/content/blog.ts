import type { Locale } from "./types";

// Words used on the blog pages. Post content itself comes from the admin panel.

export type BlogCopy = {
  nav: string;
  eyebrow: string;
  title: string;
  lead: string;
  metaTitle: string;
  metaDescription: string;
  all: string;
  latest: string;
  empty: string;
  emptyLead: string;
  readMore: string;
  minRead: (minutes: number) => string;
  published: string;
  updated: string;
  writtenBy: string;
  reviewedBy: string;
  contents: string;
  faqEyebrow: string;
  faqTitle: string;
  related: string;
  tags: string;
  share: string;
  copyLink: string;
  copied: string;
  disclaimerTitle: string;
  disclaimer: string;
  ctaTitle: string;
  ctaText: string;
  ctaBook: string;
  ctaFind: string;
  sidebarTitle: string;
  sidebarText: string;
  page: (n: number) => string;
  newer: string;
  older: string;
  categoryMetaTitle: (name: string) => string;
  categoryMetaDescription: (name: string) => string;
  categoryLead: (name: string) => string;
  pagedTitle: (title: string, n: number) => string;
  rss: string;
};

export const blogCopy: Record<Locale, BlogCopy> = {
  en: {
    nav: "Blog",
    eyebrow: "Health guides",
    title: "Physiotherapy tips and health guides",
    lead: "Practical advice from physiotherapists on pain, recovery and staying active, written for families in Lahore.",
    metaTitle: "Physiotherapy Blog: Health Guides and Tips | Khidmat Home Care",
    metaDescription:
      "Advice from physiotherapists on back pain, stroke recovery, knee and neck pain, exercises at home and caring for elderly parents in Lahore.",
    all: "All articles",
    latest: "Latest article",
    empty: "Our first articles are on the way",
    emptyLead: "In the meantime, our physiotherapists are happy to answer your questions on WhatsApp.",
    readMore: "Read article",
    minRead: (minutes) => `${minutes} min read`,
    published: "Published",
    updated: "Updated",
    writtenBy: "Written by",
    reviewedBy: "Medically reviewed by",
    contents: "On this page",
    faqEyebrow: "FAQ",
    faqTitle: "Frequently asked questions",
    related: "Keep reading",
    tags: "Topics",
    share: "Share",
    copyLink: "Copy link",
    copied: "Link copied",
    disclaimerTitle: "Medical disclaimer",
    disclaimer:
      "This article is general information, not a diagnosis or treatment plan. Everyone's condition is different, so speak to a physiotherapist or doctor about yours. In an emergency, go to the nearest hospital or call 1122.",
    ctaTitle: "Get a physiotherapist at home in Lahore",
    ctaText: "A verified physiotherapist assesses you at home and plans your recovery. See the fee before you book.",
    ctaBook: "Book on WhatsApp",
    ctaFind: "Find a physiotherapist",
    sidebarTitle: "Need help with this?",
    sidebarText: "Verified physiotherapists visit you at home anywhere in Lahore.",
    page: (n) => `Page ${n}`,
    newer: "Newer articles",
    older: "Older articles",
    categoryMetaTitle: (name) => `${name}: Physiotherapy Articles | Khidmat Home Care`,
    categoryMetaDescription: (name) =>
      `Articles from physiotherapists about ${name.toLowerCase()}: causes, exercises, recovery and when to get help at home in Lahore.`,
    categoryLead: (name) => `Articles from our physiotherapists about ${name.toLowerCase()}.`,
    pagedTitle: (title, n) => `${title} (Page ${n})`,
    rss: "RSS feed",
  },
  ur: {
    nav: "بلاگ",
    eyebrow: "صحت کی رہنمائی",
    title: "فزیوتھراپی کے مشورے اور صحت کی رہنمائی",
    lead: "درد، صحت یابی اور چست رہنے کے بارے میں فزیوتھراپسٹس کے آسان مشورے، لاہور کے گھرانوں کے لیے۔",
    metaTitle: "فزیوتھراپی بلاگ: صحت کی رہنمائی | خدمت ہوم کیئر",
    metaDescription:
      "کمر درد، فالج کے بعد بحالی، گھٹنے اور گردن کے درد، گھر پر ورزش اور بزرگوں کی دیکھ بھال پر فزیوتھراپسٹس کے مشورے۔",
    all: "تمام مضامین",
    latest: "تازہ ترین مضمون",
    empty: "ہمارے پہلے مضامین جلد آ رہے ہیں",
    emptyLead: "تب تک ہمارے فزیوتھراپسٹ واٹس ایپ پر آپ کے سوالات کے جواب دینے کے لیے حاضر ہیں۔",
    readMore: "مضمون پڑھیں",
    minRead: (minutes) => `${minutes} منٹ کا مطالعہ`,
    published: "شائع",
    updated: "تازہ کاری",
    writtenBy: "تحریر",
    reviewedBy: "طبی جائزہ",
    contents: "اس صفحے پر",
    faqEyebrow: "سوالات",
    faqTitle: "اکثر پوچھے جانے والے سوالات",
    related: "مزید پڑھیں",
    tags: "موضوعات",
    share: "شیئر کریں",
    copyLink: "لنک کاپی کریں",
    copied: "لنک کاپی ہو گیا",
    disclaimerTitle: "طبی انتباہ",
    disclaimer:
      "یہ مضمون عام معلومات ہے، تشخیص یا علاج کا منصوبہ نہیں۔ ہر شخص کی حالت مختلف ہوتی ہے، اس لیے اپنی حالت کے بارے میں فزیوتھراپسٹ یا ڈاکٹر سے بات کریں۔ ایمرجنسی میں قریبی ہسپتال جائیں یا 1122 پر کال کریں۔",
    ctaTitle: "لاہور میں گھر پر فزیوتھراپسٹ بلائیں",
    ctaText: "تصدیق شدہ فزیوتھراپسٹ گھر آ کر معائنہ کرتا ہے اور صحت یابی کا منصوبہ بناتا ہے۔ بکنگ سے پہلے فیس دیکھیں۔",
    ctaBook: "واٹس ایپ پر بک کریں",
    ctaFind: "فزیوتھراپسٹ تلاش کریں",
    sidebarTitle: "اس میں مدد چاہیے؟",
    sidebarText: "تصدیق شدہ فزیوتھراپسٹ لاہور میں کہیں بھی گھر آتے ہیں۔",
    page: (n) => `صفحہ ${n}`,
    newer: "نئے مضامین",
    older: "پرانے مضامین",
    categoryMetaTitle: (name) => `${name}: فزیوتھراپی مضامین | خدمت ہوم کیئر`,
    categoryMetaDescription: (name) =>
      `${name} کے بارے میں فزیوتھراپسٹس کے مضامین: وجوہات، ورزشیں، صحت یابی اور لاہور میں گھر پر مدد۔`,
    categoryLead: (name) => `${name} کے بارے میں ہمارے فزیوتھراپسٹس کے مضامین۔`,
    pagedTitle: (title, n) => `${title} (صفحہ ${n})`,
    rss: "آر ایس ایس فیڈ",
  },
};

export const blogPath = "/blog/";

export function blogPostPath(slug: string) {
  return `/blog/${slug}/`;
}

export function blogCategoryPath(slug: string) {
  return `/blog/category/${slug}/`;
}

/** Page 1 is the blog's front page; later pages live at /blog/page/2/ and so on. */
export function blogPagePath(n: number, categorySlug?: string) {
  const base = categorySlug ? blogCategoryPath(categorySlug) : blogPath;
  return n <= 1 ? base : `${base}page/${n}/`;
}
