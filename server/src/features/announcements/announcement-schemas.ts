import { z } from "zod"

export const announcementAudienceSchema = z.enum([
  "school_admin",
  "portal_teacher",
  "portal_parent",
  "portal_student",
])

export const announcementTargetingSchema = z.object({
  schoolMode: z.enum(["all_active", "selected"]).optional(),
  schoolIds: z.array(z.string().uuid()).max(500).optional(),
  audiences: z.array(announcementAudienceSchema).min(1).max(4),
  classSections: z
    .array(
      z.object({
        gradeId: z.string().uuid(),
        sectionId: z.string().uuid(),
      }),
    )
    .max(200)
    .optional(),
})

export const createSchoolAnnouncementSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(50_000),
  targeting: announcementTargetingSchema,
})

export const createPlatformAnnouncementSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(50_000),
  schoolMode: z.enum(["all_active", "selected"]),
  schoolIds: z.array(z.string().uuid()).max(500).optional(),
  targeting: announcementTargetingSchema,
})

export const updateAnnouncementSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  body: z.string().trim().min(1).max(50_000).optional(),
  targeting: announcementTargetingSchema.optional(),
})

export const scheduleAnnouncementSchema = z.object({
  scheduledPublishAt: z.string().datetime(),
})

export const attachUploadSchema = z.object({
  uploadId: z.string().uuid(),
  displayName: z.string().trim().min(1).max(255),
})

export const attachmentIntentSchema = z.object({
  contentType: z.enum([
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/webp",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ]),
  contentLength: z.number().int().positive().max(15_000_000),
  displayName: z.string().trim().min(1).max(255),
})