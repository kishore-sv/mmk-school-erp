import { z } from "zod"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const enquiryListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  channel: z.enum(["parent_query", "public_contact"]).optional(),
  status: z
    .enum(["open", "in_progress", "waiting_for_parent", "resolved"])
    .or(z.literal(""))
    .optional()
    .transform((v) => (v === "" || !v ? undefined : v)),
  q: z.string().trim().optional(),
  createdFrom: isoDate.optional(),
  createdTo: isoDate.optional(),
  sortBy: z.enum(["createdAt", "updatedAt", "subject"]).default("updatedAt"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
})

export const enquiryStatusSchema = z.enum(["open", "in_progress", "waiting_for_parent", "resolved"])

export const adminReplySchema = z.object({
  message: z.string().trim().min(1).max(5000),
  attachmentUploadId: z.string().uuid().optional(),
  status: enquiryStatusSchema.optional(),
})

export const adminStatusSchema = z.object({
  status: enquiryStatusSchema,
  note: z.string().trim().max(2000).optional(),
})

export const adminInternalNoteSchema = z.object({
  body: z.string().trim().min(1).max(5000),
})

export const adminFollowUpSchema = z.object({
  followUpOutcome: z.string().trim().min(1).max(5000),
  status: enquiryStatusSchema.optional(),
})

export const publicContactSchema = z.object({
  contactName: z.string().trim().min(1).max(120),
  contactEmail: z.string().trim().email().max(320),
  contactPhone: z.string().trim().min(6).max(32),
  subject: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(5000),
  attachmentUploadId: z.string().uuid().optional(),
})

export const enquiryUploadIntentSchema = z.object({
  contentType: z.enum([
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ]),
  contentLength: z.number().int().positive().max(5_000_000),
})

export const enquiryUploadCompleteSchema = z.object({
  uploadId: z.string().uuid(),
  sessionUploadActorId: z.string().uuid(),
})

export const publicContactSubmitSchema = publicContactSchema.extend({
  sessionUploadActorId: z.string().uuid().optional(),
})