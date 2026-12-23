import { z } from "zod"

import type { HelpAudience } from "../../db/schema/help"

const audienceSchema = z.enum(["school_admin", "portal_teacher", "portal_student", "portal_parent"])

export const helpArticleUpsertSchema = z.object({
  categoryId: z.string().uuid(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers, and hyphens."),
  title: z.string().trim().min(2).max(200),
  summary: z.string().trim().min(10).max(500),
  bodyMarkdown: z.string().trim().min(20),
  audiences: z.array(audienceSchema).min(1),
  platforms: z.enum(["web", "mobile", "both"]),
  readingMinutes: z.coerce.number().int().min(1).max(120).default(3),
  moduleKey: z.string().trim().max(80).optional().or(z.literal("")),
  keywords: z.array(z.string().trim().max(40)).max(20).default([]),
  prerequisites: z.string().trim().max(2000).optional().or(z.literal("")),
  isFaq: z.boolean().default(false),
  relatedArticleIds: z.array(z.string().uuid()).max(10).default([]),
})

export type HelpArticleUpsert = z.infer<typeof helpArticleUpsertSchema>

export type HelpAudienceValue = HelpAudience