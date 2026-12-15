import type { AdmissionThemeTokens, AdmissionWebsiteSection } from "./admission-portal-defaults"
import { ensureSectionIds } from "./admission-portal-defaults"

/** Standard public school website payload (schema version 1). */
export const ADMISSION_WEBSITE_SCHEMA_VERSION = 1

export type AdmissionWebsitePageId =
  | "home"
  | "about"
  | "academics"
  | "facilities"
  | "gallery"
  | "admissions"
  | "contact"

export type AdmissionWebsiteNavItem = {
  pageId: AdmissionWebsitePageId
  label: string
  enabled: boolean
}

export type AdmissionWebsiteSectionVisibility = {
  enabled: boolean
}

export type AdmissionWhyChooseCard = {
  id: string
  title: string
  description: string
  iconKey?: string
  imageStorageKey?: string
  enabled: boolean
}

export type AdmissionPublishedMediaEntry = {
  url: string
  alt: string
  caption: string
  category: string
  mediaKind: string
  storageKey: string
}

export type AdmissionWebsiteBannerTextAlign = "left" | "center" | "right"

export type AdmissionWebsiteBanner = {
  enabled: boolean
  text: string
  textAlign: AdmissionWebsiteBannerTextAlign
}

export type AdmissionStandardWebsiteDraft = {
  schemaVersion: typeof ADMISSION_WEBSITE_SCHEMA_VERSION
  templateId: "standard"
  theme: AdmissionThemeTokens
  branding: {
    tagline: string
    showLogoInHeader: boolean
    showLogoInFooter: boolean
  }
  banner: AdmissionWebsiteBanner
  navigation: AdmissionWebsiteNavItem[]
  pages: Record<
    AdmissionWebsitePageId,
    {
      enabled: boolean
      seo?: { title?: string; description?: string }
    }
  >
  home: {
    hero: {
      enabled: boolean
      headline: string
      description: string
      imageStorageKey?: string
      videoStorageKey?: string
      videoPosterStorageKey?: string
      imageUrl?: string | null
      videoUrl?: string | null
      videoPosterUrl?: string | null
      primaryCtaLabel: string
      secondaryCtaLabel?: string
      secondaryCtaHref?: string
    }
    introduction: { enabled: boolean; title: string; body: string; readMoreHref: string }
    principal: {
      enabled: boolean
      name: string
      designation: string
      message: string
      photoStorageKey?: string
    }
    whyChoose: { enabled: boolean; title: string; cards: AdmissionWhyChooseCard[] }
    academicsHighlight: { enabled: boolean; title: string; body: string }
    facilitiesHighlight: { enabled: boolean; title: string; body: string }
    achievements: {
      enabled: boolean
      title: string
      items: Array<{ id: string; title: string; description: string; year?: string }>
    }
    announcements: { enabled: boolean; title: string }
    galleryPreview: { enabled: boolean; title: string; mediaIds: string[] }
    testimonials: { enabled: boolean; title: string; testimonialIds: string[] }
    admissionsCta: { enabled: boolean; title: string; body: string }
    contactStrip: { enabled: boolean; title: string }
  }
  about: {
    overview: string
    establishmentYear?: string
    vision: string
    mission: string
    philosophy: string
    chairman: { enabled: boolean; name: string; designation: string; message: string; photoStorageKey?: string }
    showAchievements: boolean
  }
  academics: {
    boardNote: string
    curriculum: string
    classesOfferedNote: string
    methodology: string
    approach: string
    coCurricular: string
    assessment: string
  }
  admissions: {
    eligibility: string
    procedure: string
    importantDatesNote: string
    requiredDocuments: string
    feeNote: string
    faq: Array<{ id: string; question: string; answer: string }>
  }
  contact: {
    officeHours: string
    mapsUrl: string
    additionalPhones: string[]
  }
}

export type AdmissionPublishedStandardWebsite = AdmissionStandardWebsiteDraft & {
  media: Record<string, AdmissionPublishedMediaEntry>
  facilities: Array<{
    id: string
    title: string
    description: string
    imageUrl: string | null
  }>
  announcements: Array<{
    id: string
    title: string
    body: string
    imageUrl: string | null
    publishAt: string | null
  }>
  testimonials: Array<{
    id: string
    displayName: string
    relationship: string
    body: string
    imageUrl: string | null
  }>
  erpSnapshot: {
    board: string | null
    classNames: string[]
    description: string | null
  }
}

export type AdmissionLegacyWebsiteDraft = {
  templateId: string
  theme: AdmissionThemeTokens
  sections: AdmissionWebsiteSection[]
}

export function isStandardWebsiteDraft(value: unknown): value is AdmissionStandardWebsiteDraft {
  if (!value || typeof value !== "object") {
    return false
  }
  const row = value as AdmissionStandardWebsiteDraft
  return row.schemaVersion === ADMISSION_WEBSITE_SCHEMA_VERSION && row.templateId === "standard" && Array.isArray(row.navigation)
}

export function defaultNavigation(): AdmissionWebsiteNavItem[] {
  return [
    { pageId: "home", label: "Home", enabled: true },
    { pageId: "about", label: "About Us", enabled: true },
    { pageId: "academics", label: "Academics", enabled: true },
    { pageId: "facilities", label: "Facilities", enabled: true },
    { pageId: "gallery", label: "Gallery", enabled: true },
    { pageId: "admissions", label: "Admissions", enabled: true },
    { pageId: "contact", label: "Contact Us", enabled: true },
  ]
}

export function defaultStandardWebsite(schoolName: string, description?: string | null): AdmissionStandardWebsiteDraft {
  const intro =
    description?.trim() ||
    "We provide a safe, inclusive learning environment focused on academic excellence and character development."
  return {
    schemaVersion: ADMISSION_WEBSITE_SCHEMA_VERSION,
    templateId: "standard",
    theme: {
      primary: "oklch(0.45 0.12 250)",
      secondary: "oklch(0.55 0.08 250)",
      accent: "oklch(0.55 0.08 250)",
      muted: "oklch(0.97 0.01 250)",
      background: "oklch(0.99 0.005 250)",
      foreground: "oklch(0.2 0.02 250)",
    },
    branding: {
      tagline: "Learning with purpose and care",
      showLogoInHeader: true,
      showLogoInFooter: true,
    },
    banner: {
      enabled: false,
      text: "",
      textAlign: "center",
    },
    navigation: defaultNavigation(),
    pages: {
      home: { enabled: true },
      about: { enabled: true, seo: { title: `About ${schoolName}` } },
      academics: { enabled: true, seo: { title: `Academics | ${schoolName}` } },
      facilities: { enabled: true, seo: { title: `Facilities | ${schoolName}` } },
      gallery: { enabled: true, seo: { title: `Gallery | ${schoolName}` } },
      admissions: { enabled: true, seo: { title: `Admissions | ${schoolName}` } },
      contact: { enabled: true, seo: { title: `Contact | ${schoolName}` } },
    },
    home: {
      hero: {
        enabled: true,
        headline: `Welcome to ${schoolName}`,
        description: "Discover our school community, programmes, and admission process.",
        primaryCtaLabel: "Apply for admission",
        secondaryCtaLabel: "Learn more",
        secondaryCtaHref: "/about",
      },
      introduction: {
        enabled: true,
        title: "About our school",
        body: intro,
        readMoreHref: "/about",
      },
      principal: {
        enabled: false,
        name: "",
        designation: "Principal",
        message: "",
      },
      whyChoose: {
        enabled: true,
        title: "Why choose our school",
        cards: [
          {
            id: "why-1",
            title: "Holistic education",
            description: "Balanced academics, values, and co-curricular opportunities for every learner.",
            iconKey: "school",
            enabled: true,
          },
          {
            id: "why-2",
            title: "Safe campus",
            description: "A caring environment with attention to student wellbeing and campus security.",
            iconKey: "shield",
            enabled: true,
          },
          {
            id: "why-3",
            title: "Experienced faculty",
            description: "Dedicated teachers who support students through every stage of their journey.",
            iconKey: "users",
            enabled: true,
          },
        ],
      },
      academicsHighlight: {
        enabled: true,
        title: "Academics",
        body: "A structured curriculum designed to build strong fundamentals and critical thinking.",
      },
      facilitiesHighlight: {
        enabled: true,
        title: "Campus facilities",
        body: "Modern classrooms, labs, library, sports, and support services for students.",
      },
      achievements: { enabled: true, title: "Achievements", items: [] },
      announcements: { enabled: true, title: "Announcements" },
      galleryPreview: { enabled: true, title: "Life at school", mediaIds: [] },
      testimonials: { enabled: false, title: "Parent voices", testimonialIds: [] },
      admissionsCta: {
        enabled: true,
        title: "Admissions open",
        body: "Create your account to start an application when admissions are open.",
      },
      contactStrip: { enabled: true, title: "Visit us" },
    },
    about: {
      overview: intro,
      establishmentYear: "",
      vision: "",
      mission: "",
      philosophy: "",
      chairman: { enabled: false, name: "", designation: "", message: "" },
      showAchievements: true,
    },
    academics: {
      boardNote: "",
      curriculum: "",
      classesOfferedNote: "",
      methodology: "",
      approach: "",
      coCurricular: "",
      assessment: "",
    },
    admissions: {
      eligibility: "",
      procedure: "",
      importantDatesNote: "",
      requiredDocuments: "",
      feeNote: "",
      faq: [],
    },
    contact: {
      officeHours: "",
      mapsUrl: "",
      additionalPhones: [],
    },
  }
}

export function migrateLegacyWebsiteToStandard(
  legacy: AdmissionLegacyWebsiteDraft,
  schoolName: string,
  description?: string | null,
): AdmissionStandardWebsiteDraft {
  const base = defaultStandardWebsite(schoolName, description)
  const sections = ensureSectionIds(legacy.sections ?? [])
  const section = (type: string) => sections.find((s) => s.type === type && s.enabled !== false)

  const hero = section("hero")
  if (hero) {
    base.home.hero.headline = typeof hero.headline === "string" ? hero.headline : base.home.hero.headline
    base.home.hero.description =
      typeof hero.subheadline === "string" ? hero.subheadline : base.home.hero.description
    if (typeof hero.ctaLabel === "string" && hero.ctaLabel.trim()) {
      base.home.hero.primaryCtaLabel = hero.ctaLabel
    }
    if (typeof hero.imageStorageKey === "string") {
      base.home.hero.imageStorageKey = hero.imageStorageKey
    }
  }

  const about = section("about")
  if (about) {
    base.home.introduction.title = typeof about.title === "string" ? about.title : base.home.introduction.title
    base.home.introduction.body = typeof about.body === "string" ? about.body : base.home.introduction.body
    base.about.overview = base.home.introduction.body
  }

  const gallery = section("gallery")
  if (gallery && Array.isArray(gallery.mediaIds)) {
    base.home.galleryPreview.mediaIds = gallery.mediaIds.filter((id) => typeof id === "string") as string[]
  }

  base.theme = { ...base.theme, ...legacy.theme }
  return base
}

function defaultBannerFromWebsite(site: AdmissionStandardWebsiteDraft): AdmissionWebsiteBanner {
  const existing = site.banner
  if (existing && typeof existing === "object") {
    const textAlign =
      existing.textAlign === "left" || existing.textAlign === "right" ? existing.textAlign : "center"
    return {
      enabled: Boolean(existing.enabled),
      text: typeof existing.text === "string" ? existing.text : "",
      textAlign,
    }
  }
  const legacyText = site.academics?.boardNote?.trim()
  if (legacyText) {
    return { enabled: true, text: legacyText, textAlign: "center" }
  }
  return { enabled: false, text: "", textAlign: "center" }
}

export function ensureStandardWebsiteDraft(
  raw: unknown,
  schoolName: string,
  description?: string | null,
): AdmissionStandardWebsiteDraft {
  if (isStandardWebsiteDraft(raw)) {
    return { ...raw, banner: defaultBannerFromWebsite(raw) }
  }
  const legacy = raw as AdmissionLegacyWebsiteDraft
  if (legacy?.sections && legacy?.theme) {
    return migrateLegacyWebsiteToStandard(legacy, schoolName, description)
  }
  return defaultStandardWebsite(schoolName, description)
}