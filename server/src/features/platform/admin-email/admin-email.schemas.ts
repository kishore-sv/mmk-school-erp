import { z } from "zod"

const emailAddress = z.string().trim().email().max(320)

export const emailListSchema = z.array(emailAddress).max(50).default([])

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

export const createSenderSchema = z.object({
  displayName: z.string().trim().min(1).max(120),
  emailAddress: emailAddress,
  domain: z.string().trim().min(1).max(253),
  replyTo: emailAddress.optional().nullable(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
})

export const updateSenderSchema = createSenderSchema.partial()

export const composeSendSchema = z.object({
  senderId: z.string().uuid(),
  to: z.array(emailAddress).min(1, "Add at least one recipient.").max(50),
  cc: emailListSchema.optional(),
  bcc: emailListSchema.optional(),
  replyTo: emailAddress.optional().nullable(),
  subject: z.string().trim().min(1).max(500),
  htmlBody: z.string().min(1),
  textBody: z.string().optional(),
  attachmentUploadIds: z.array(z.string().uuid()).max(10).optional(),
  draftId: z.string().uuid().optional(),
})

export const draftUpsertSchema = z.object({
  senderId: z.string().uuid().nullable().optional(),
  to: emailListSchema.optional(),
  cc: emailListSchema.optional(),
  bcc: emailListSchema.optional(),
  replyTo: emailAddress.optional().nullable(),
  subject: z.string().max(500).optional(),
  htmlBody: z.string().optional(),
  textBody: z.string().optional(),
  attachmentUploadIds: z.array(z.string().uuid()).max(10).optional(),
})

export const sentListQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(200).optional(),
  senderId: z.string().uuid().optional(),
  status: z.string().trim().max(40).optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
})

export const attachmentUploadIntentSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(1).max(120),
  contentLength: z.coerce.number().int().positive(),
})

export const attachmentUploadCompleteSchema = z.object({
  uploadId: z.string().uuid(),
  fileName: z.string().trim().min(1).max(200),
})