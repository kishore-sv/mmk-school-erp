export type AdmissionFormFieldConfig = {
  key: string
  label: string
  section: "student" | "parent" | "academic" | "custom"
  type: "text" | "email" | "phone" | "date" | "select" | "textarea"
  required: boolean
  options?: string[]
}

export type AdmissionDocumentRequirement = {
  key: string
  label: string
  required: boolean
  helpText?: string
}

export type AdmissionPublishedFormConfig = {
  version: number
  fields: AdmissionFormFieldConfig[]
  documents: AdmissionDocumentRequirement[]
}

export type AdmissionThemeTokens = {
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

export type AdmissionWebsiteSection = {
  id: string
  type: string
  enabled: boolean
  variant?: string
} & Record<string, unknown>

export type AdmissionPublishedWebsite = {
  templateId: string
  theme: AdmissionThemeTokens
  sections: AdmissionWebsiteSection[]
}

export type AdmissionPortalSettings = {
  websiteEnabled: boolean
  applicationsEnabled: boolean
  publicEnquiryEmail?: string
  contactPhone?: string
  contactAddress?: string
  socialLinks?: { platform: string; url: string }[]
}

export type AdmissionPortalSeo = {
  title?: string
  description?: string
  keywords?: string[]
  ogTitle?: string
  ogDescription?: string
  ogImageStorageKey?: string
  faviconStorageKey?: string
  canonicalUrl?: string
  indexable: boolean
}

export type AdmissionPortalDraftSettings = {
  general: AdmissionPortalSettings
  seo: AdmissionPortalSeo
}

export function defaultPortalSettings(): AdmissionPortalSettings {
  return {
    websiteEnabled: true,
    applicationsEnabled: true,
    publicEnquiryEmail: "",
    contactPhone: "",
    contactAddress: "",
    socialLinks: [],
  }
}

export function defaultPortalSeo(schoolName: string): AdmissionPortalSeo {
  return {
    title: `${schoolName} Admissions`,
    description: `Apply for admission to ${schoolName}. View dates, fees, and eligible classes.`,
    keywords: [schoolName, "admissions", "school application"],
    ogTitle: `${schoolName} Admissions`,
    ogDescription: `Official admissions information for ${schoolName}.`,
    indexable: true,
  }
}

export function ensureSectionIds(sections: AdmissionWebsiteSection[]): AdmissionWebsiteSection[] {
  return sections.map((section, index) => ({
    ...section,
    id: section.id || `${section.type}-${index + 1}`,
  }))
}

export function defaultFormConfig(version = 1): AdmissionPublishedFormConfig {
  return {
    version,
    fields: [
      { key: "applicantFirstName", label: "Student first name", section: "student", type: "text", required: true },
      { key: "applicantLastName", label: "Student last name", section: "student", type: "text", required: true },
      { key: "dateOfBirth", label: "Date of birth", section: "student", type: "date", required: true },
      { key: "gender", label: "Gender", section: "student", type: "select", required: false, options: ["Female", "Male", "Other", "Prefer not to say"] },
      { key: "addressLine1", label: "Residential address", section: "student", type: "textarea", required: false },
      { key: "parentFirstName", label: "Parent / guardian first name", section: "parent", type: "text", required: true },
      { key: "parentLastName", label: "Parent / guardian last name", section: "parent", type: "text", required: true },
      { key: "parentEmail", label: "Parent email", section: "parent", type: "email", required: true },
      { key: "parentPhone", label: "Parent phone", section: "parent", type: "phone", required: true },
      { key: "previousSchool", label: "Previous school", section: "academic", type: "text", required: false },
    ],
    documents: [
      { key: "birth_certificate", label: "Birth certificate", required: true },
      { key: "photo", label: "Recent photograph", required: true },
      { key: "report_card", label: "Previous report card", required: false },
    ],
  }
}

export function defaultPublishedWebsite(schoolName: string): AdmissionPublishedWebsite {
  return {
    templateId: "classic",
    theme: {
      primary: "oklch(0.45 0.12 250)",
      accent: "oklch(0.55 0.08 250)",
      muted: "oklch(0.97 0.01 250)",
    },
    sections: ensureSectionIds([
      { id: "announcement-1", type: "announcement", enabled: true, text: `Admissions are open at ${schoolName}.` },
      {
        id: "navigation-1",
        type: "navigation",
        enabled: true,
        variant: "simple",
        showCta: true,
        ctaLabel: "Apply",
      },
      {
        id: "hero-1",
        type: "hero",
        enabled: true,
        variant: "static",
        headline: `Welcome to ${schoolName}`,
        subheadline: "Explore admission details and submit an application for your child online.",
        ctaLabel: "Start application",
      },
      {
        id: "about-1",
        type: "about",
        enabled: true,
        variant: "text-image",
        title: "About our school",
        body: "We provide a safe, inclusive learning environment focused on academic excellence and character development.",
      },
      { id: "admission-info-1", type: "admission_info", enabled: true, title: "Admission information" },
      { id: "contact-1", type: "contact", enabled: true, title: "Contact us" },
      {
        id: "cta-1",
        type: "cta",
        enabled: true,
        title: "Ready to apply?",
        body: "Create your account to save a draft and submit when you are ready.",
      },
      { id: "footer-1", type: "footer", enabled: true, variant: "simple", note: `© ${new Date().getFullYear()} ${schoolName}` },
    ]),
  }
}