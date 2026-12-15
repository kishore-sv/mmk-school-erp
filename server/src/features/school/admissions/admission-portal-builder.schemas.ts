import { z } from "zod"

import { ADMISSION_WEBSITE_SCHEMA_VERSION } from "./admission-website-model"

/** Theme tokens may use oklch() (default presets) or hex from the admin colour picker. */
const portalColorToken = z
  .string()
  .min(1)
  .max(120)
  .refine(
    (value) => {
      const trimmed = value.trim()
      return /^oklch\([^)]+\)$/i.test(trimmed) || /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(trimmed)
    },
    { message: "Use oklch() or hex colour values." },
  )

export const portalThemeSchema = z.object({
  primary: portalColorToken,
  secondary: portalColorToken.optional(),
  background: portalColorToken.optional(),
  foreground: portalColorToken.optional(),
  muted: portalColorToken,
  mutedForeground: portalColorToken.optional(),
  accent: portalColorToken,
  border: portalColorToken.optional(),
  card: portalColorToken.optional(),
  destructive: portalColorToken.optional(),
})

export const websiteSectionSchema = z
  .object({
    id: z.string().min(1).max(80),
    type: z.string().min(1).max(40),
    enabled: z.boolean(),
    variant: z.string().max(40).optional(),
  })
  .passthrough()

const websitePageIdSchema = z.enum(["home", "about", "academics", "facilities", "gallery", "admissions", "contact"])

const pageSeoSchema = z.object({
  title: z.string().max(120).optional(),
  description: z.string().max(320).optional(),
})

const whyChooseCardSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().max(200),
  description: z.string().max(800),
  iconKey: z.string().max(40).optional(),
  imageStorageKey: z.string().max(500).optional(),
  enabled: z.boolean(),
})

export const standardWebsiteDraftSchema = z.object({
  schemaVersion: z.literal(ADMISSION_WEBSITE_SCHEMA_VERSION),
  templateId: z.literal("standard"),
  theme: portalThemeSchema,
  branding: z.object({
    tagline: z.string().max(200),
    showLogoInHeader: z.boolean(),
    showLogoInFooter: z.boolean(),
  }),
  banner: z.object({
    enabled: z.boolean(),
    text: z.string().max(500),
    textAlign: z.enum(["left", "center", "right"]),
  }),
  navigation: z.array(
    z.object({
      pageId: websitePageIdSchema,
      label: z.string().max(80),
      enabled: z.boolean(),
    }),
  ),
  pages: z.record(
    websitePageIdSchema,
    z.object({
      enabled: z.boolean(),
      seo: pageSeoSchema.optional(),
    }),
  ),
  home: z.object({
    hero: z.object({
      enabled: z.boolean(),
      headline: z.string().max(200),
      description: z.string().max(600),
      imageStorageKey: z.preprocess(
        (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
        z.string().max(500).optional(),
      ),
      videoStorageKey: z.string().max(500).optional(),
      videoPosterStorageKey: z.string().max(500).optional(),
      primaryCtaLabel: z.string().max(80),
      secondaryCtaLabel: z.string().max(80).optional(),
      secondaryCtaHref: z.string().max(200).optional(),
    }),
    introduction: z.object({
      enabled: z.boolean(),
      title: z.string().max(200),
      body: z.string().max(4000),
      readMoreHref: z.string().max(200),
    }),
    principal: z.object({
      enabled: z.boolean(),
      name: z.string().max(120),
      designation: z.string().max(120),
      message: z.string().max(4000),
      photoStorageKey: z.string().max(500).optional(),
    }),
    whyChoose: z.object({
      enabled: z.boolean(),
      title: z.string().max(200),
      cards: z.array(whyChooseCardSchema).max(12),
    }),
    academicsHighlight: z.object({ enabled: z.boolean(), title: z.string().max(200), body: z.string().max(2000) }),
    facilitiesHighlight: z.object({ enabled: z.boolean(), title: z.string().max(200), body: z.string().max(2000) }),
    achievements: z.object({
      enabled: z.boolean(),
      title: z.string().max(200),
      items: z.array(
        z.object({
          id: z.string().max(80),
          title: z.string().max(200),
          description: z.string().max(800),
          year: z.string().max(20).optional(),
        }),
      ),
    }),
    announcements: z.object({ enabled: z.boolean(), title: z.string().max(200) }),
    galleryPreview: z.object({ enabled: z.boolean(), title: z.string().max(200), mediaIds: z.array(z.string().uuid()) }),
    testimonials: z.object({ enabled: z.boolean(), title: z.string().max(200), testimonialIds: z.array(z.string().uuid()) }),
    admissionsCta: z.object({ enabled: z.boolean(), title: z.string().max(200), body: z.string().max(800) }),
    contactStrip: z.object({ enabled: z.boolean(), title: z.string().max(200) }),
  }),
  about: z.object({
    overview: z.string().max(8000),
    establishmentYear: z.string().max(20).optional(),
    vision: z.string().max(4000),
    mission: z.string().max(4000),
    philosophy: z.string().max(4000),
    chairman: z.object({
      enabled: z.boolean(),
      name: z.string().max(120),
      designation: z.string().max(120),
      message: z.string().max(4000),
      photoStorageKey: z.string().max(500).optional(),
    }),
    showAchievements: z.boolean(),
  }),
  academics: z.object({
    boardNote: z.string().max(2000),
    curriculum: z.string().max(4000),
    classesOfferedNote: z.string().max(2000),
    methodology: z.string().max(4000),
    approach: z.string().max(4000),
    coCurricular: z.string().max(4000),
    assessment: z.string().max(4000),
  }),
  admissions: z.object({
    eligibility: z.string().max(4000),
    procedure: z.string().max(4000),
    importantDatesNote: z.string().max(2000),
    requiredDocuments: z.string().max(4000),
    feeNote: z.string().max(2000),
    faq: z.array(
      z.object({
        id: z.string().max(80),
        question: z.string().max(300),
        answer: z.string().max(2000),
      }),
    ),
  }),
  contact: z.object({
    officeHours: z.string().max(500),
    mapsUrl: z.string().max(500).optional().or(z.literal("")),
    additionalPhones: z.array(z.string().max(32)).max(5),
  }),
})

export const legacyDraftWebsiteSchema = z.object({
  templateId: z.string().min(1).max(40),
  theme: portalThemeSchema,
  sections: z.array(websiteSectionSchema).min(1).max(40),
})

export const draftWebsiteSchema = z.union([standardWebsiteDraftSchema, legacyDraftWebsiteSchema])

export const draftFormConfigSchema = z.object({
  fields: z.array(
    z.object({
      key: z.string().min(1).max(80),
      label: z.string().min(1).max(200),
      section: z.enum(["student", "parent", "academic", "custom"]),
      type: z.enum(["text", "email", "phone", "date", "select", "textarea"]),
      required: z.boolean(),
      options: z.array(z.string()).optional(),
      enabled: z.boolean().optional(),
    }),
  ),
  documents: z.array(
    z.object({
      key: z.string().min(1).max(80),
      label: z.string().min(1).max(200),
      required: z.boolean(),
      helpText: z.string().max(500).optional(),
      enabled: z.boolean().optional(),
    }),
  ),
})

export const portalSettingsSchema = z.object({
  websiteEnabled: z.boolean().default(true),
  applicationsEnabled: z.boolean().default(true),
  publicEnquiryEmail: z.string().email().max(320).optional().or(z.literal("")),
  contactPhone: z.string().max(32).optional(),
  contactAddress: z.string().max(500).optional(),
  socialLinks: z
    .array(z.object({ platform: z.string().max(40), url: z.string().url().max(500) }))
    .max(10)
    .optional(),
})

export const portalSeoSchema = z.object({
  title: z.string().max(120).optional(),
  description: z.string().max(320).optional(),
  keywords: z.array(z.string().max(40)).max(20).optional(),
  ogTitle: z.string().max(120).optional(),
  ogDescription: z.string().max(320).optional(),
  ogImageStorageKey: z.string().max(500).optional(),
  faviconStorageKey: z.string().max(500).optional(),
  canonicalUrl: z.string().url().max(500).optional().or(z.literal("")),
  indexable: z.boolean().default(true),
})

export const draftSettingsSchema = z.object({
  general: portalSettingsSchema,
  seo: portalSeoSchema,
})

export const patchDraftSchema = z
  .object({
    website: draftWebsiteSchema.optional(),
    formConfig: draftFormConfigSchema.optional(),
    settings: draftSettingsSchema.optional(),
    templateId: z.string().optional(),
  })
  .refine((v) => v.website || v.formConfig || v.settings || v.templateId, {
    message: "Provide at least one draft field to save.",
  })

export const admissionCycleBodySchema = z.object({
  academicYearId: z.string().uuid(),
  status: z.enum(["draft", "open", "closed"]).optional(),
  opensOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  closesOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  applicationFeeEnabled: z.boolean().optional(),
  defaultApplicationFeePaise: z.number().int().min(0).nullable().optional(),
  gradeFeeOverrides: z.record(z.string().uuid(), z.number().int().min(0)).optional(),
  eligibleGradeIds: z.array(z.string().uuid()).optional(),
  defaultCorrectionDeadlineDays: z.number().int().min(1).max(90).nullable().optional(),
})

export const customDomainBodySchema = z.object({
  hostname: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/),
})

export const portalAssetIntentSchema = z.object({
  contentType: z.enum(["image/png", "image/jpeg", "image/webp", "video/mp4", "video/webm"]),
  contentLength: z.number().int().positive().max(50_000_000),
})