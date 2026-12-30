import { z } from "zod"

export const SUPPORT_TICKET_STATUSES = [
  "open",
  "in_progress",
  "waiting_for_school",
  "resolved",
  "closed",
] as const

export type SupportTicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number]

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024

const attachmentContentTypes = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/plain",
] as const

export const supportTicketUploadIntentSchema = z.object({
  contentType: z.enum(attachmentContentTypes),
  contentLength: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
  fileName: z.string().trim().min(1).max(255),
})

export const supportTicketUploadCompleteSchema = z.object({
  uploadId: z.string().uuid(),
  fileName: z.string().trim().min(1).max(255),
})

export const createSupportTicketSchema = z.object({
  subject: z.string().trim().min(3, "Enter at least 3 characters.").max(200),
  description: z.string().trim().min(3, "Enter at least 3 characters.").max(10_000),
  attachmentUploadId: z.string().uuid().optional(),
  attachmentFileName: z.string().trim().max(255).optional(),
})

export const schoolListTicketsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(25),
  status: z.enum(SUPPORT_TICKET_STATUSES).optional(),
  q: z.string().trim().max(200).optional(),
})

export const platformListTicketsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(25),
  status: z.enum(SUPPORT_TICKET_STATUSES).optional(),
  schoolId: z.string().uuid().optional(),
  q: z.string().trim().max(200).optional(),
  createdFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  createdTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

export const updateTicketStatusSchema = z.object({
  status: z.enum(SUPPORT_TICKET_STATUSES),
})

export const postTicketMessageSchema = z.object({
  message: z.string().trim().min(1).max(5000),
  visibility: z.enum(["public", "internal"]).default("public"),
})

export { MAX_ATTACHMENT_BYTES, attachmentContentTypes }