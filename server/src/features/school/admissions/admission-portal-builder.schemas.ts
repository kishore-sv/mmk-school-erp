import { z } from "zod"

const oklchColor = z.string().regex(/^oklch\(.+\)$/, "Use oklch() color values.")

export const portalThemeSchema = z.object({
  primary: oklchColor,
  secondary: oklchColor.optional(),
  background: oklchColor.optional(),
  foreground: oklchColor.optional(),
  muted: oklchColor,
  mutedForeground: oklchColor.optional(),
  accent: oklchColor,
  border: oklchColor.optional(),
  card: oklchColor.optional(),
  destructive: oklchColor.optional(),
})

export const websiteSectionSchema = z
  .object({
    id: z.string().min(1).max(80),
    type: z.string().min(1).max(40),
    enabled: z.boolean(),
    variant: z.string().max(40).optional(),
  })
  .passthrough()

export const draftWebsiteSchema = z.object({
  templateId: z.string().min(1).max(40),
  theme: portalThemeSchema,
  sections: z.array(websiteSectionSchema).min(1).max(40),
})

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
  contentType: z.enum(["image/png", "image/jpeg", "image/webp"]),
  contentLength: z.number().int().positive().max(5_000_000),
})