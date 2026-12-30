/** Resend attachment limits (approximate; enforce below provider hard limits). */
export const MAX_EMAIL_ATTACHMENT_BYTES = 10 * 1024 * 1024
export const MAX_EMAIL_ATTACHMENTS = 10
export const MAX_TOTAL_ATTACHMENT_BYTES = 40 * 1024 * 1024

export const ADMIN_EMAIL_JOB_TYPE = "communication.admin_composed"

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
])