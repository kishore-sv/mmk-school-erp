import { z } from "zod"

export const updateAnnouncementFooterSchema = z.object({
  enabled: z.boolean(),
  bodyText: z.string().max(8000).nullable(),
  imageStorageUploadId: z.string().uuid().nullable().optional(),
  clearImage: z.boolean().optional(),
})

export const footerImageIntentSchema = z.object({
  contentType: z.enum(["image/png", "image/jpeg", "image/webp"]),
  contentLength: z.number().int().positive().max(2_000_000),
})