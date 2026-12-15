export type PublicSitePageId =
  | "home"
  | "about"
  | "academics"
  | "facilities"
  | "gallery"
  | "admissions"
  | "contact"

export type PublicSiteNavItem = {
  pageId: PublicSitePageId
  label: string
  enabled: boolean
}

export type PublicSiteTheme = {
  primary: string
  secondary?: string
  background?: string
  foreground?: string
  muted: string
  mutedForeground?: string
  accent: string
  border?: string
  card?: string
  destructive?: string
}

export type PublicSiteSchool = {
  name: string
  logoUrl?: string | null
  bannerUrl?: string | null
  email?: string
  phone?: string
  address?: string
  description?: string | null
  website?: string | null
}

export type PublicSiteMediaEntry = {
  url: string
  alt: string
  caption: string
  category: string
  mediaKind: string
  storageKey: string
}

export type PublicSitePublishedWebsite = {
  schemaVersion: number
  templateId: "standard"
  theme: PublicSiteTheme
  branding: {
    tagline: string
    showLogoInHeader: boolean
    showLogoInFooter: boolean
  }
  banner?: {
    enabled: boolean
    text: string
    textAlign: "left" | "center" | "right"
  }
  navigation: PublicSiteNavItem[]
  pages: Record<PublicSitePageId, { enabled: boolean; seo?: { title?: string; description?: string } }>
  home: {
    hero: {
      enabled: boolean
      headline: string
      description: string
      imageStorageKey?: string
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
    whyChoose: {
      enabled: boolean
      title: string
      cards: Array<{
        id: string
        title: string
        description: string
        iconKey?: string
        imageStorageKey?: string
        enabled: boolean
      }>
    }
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
    mapsUrl?: string
    additionalPhones: string[]
  }
  media: Record<string, PublicSiteMediaEntry>
  facilities: Array<{ id: string; title: string; description: string; imageUrl: string | null }>
  announcements: Array<{ id: string; title: string; body: string; imageUrl: string | null; publishAt: string | null }>
  testimonials: Array<{
    id: string
    displayName: string
    relationship: string
    body: string
    imageUrl: string | null
  }>
  erpSnapshot: { board: string | null; classNames: string[]; description: string | null }
}

export type PublicSiteAdmissionContext = {
  admissionsOpen: boolean
  academicYearName?: string | null
  eligibleClassNames?: string[]
  applicationFeesEnabled?: boolean
}

export type PublicSiteSettings = {
  websiteEnabled?: boolean
  applicationsEnabled?: boolean
  socialLinks?: Array<{ platform: string; url: string }>
}

export function isStandardPublishedWebsite(website: unknown): website is PublicSitePublishedWebsite {
  return (
    Boolean(website) &&
    typeof website === "object" &&
    (website as PublicSitePublishedWebsite).templateId === "standard" &&
    typeof (website as PublicSitePublishedWebsite).home === "object"
  )
}