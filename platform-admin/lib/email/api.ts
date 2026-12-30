import { api } from "@/lib/api"

export type EmailSender = {
  id: string
  displayName: string
  emailAddress: string
  domain: string
  replyTo: string | null
  isDefault: boolean
  isActive: boolean
  verificationStatus: string
}

export type EligibleDomain = {
  name: string
  status: string
  canSend: boolean
}

export type EmailCentreStats = {
  total: number
  delivered: number
  pending: number
  failed: number
}

export type SentEmailSummary = {
  id: string
  date: string
  from: string
  to: string[]
  subject: string
  preview: string
  status: string
  emailJobId: string | null
  resendEmailId: string | null
}

export type SentEmailAttachment = {
  id: string
  storageUploadId: string
  originalFilename: string
  mimeType: string
  fileSize: number
}

export type SentEmailDetail = {
  id: string
  from: { displayName: string; address: string }
  to: string[]
  cc: string[]
  bcc: string[]
  replyTo: string | null
  subject: string
  htmlBody: string
  textBody: string
  status: string
  queueStatus: string | null
  resendEmailId: string | null
  lastError: string | null
  deliveryDelayed: boolean
  attachments: SentEmailAttachment[]
  createdAt: string
  queuedAt: string | null
  sentAt: string | null
  deliveredAt: string | null
  webhookEvents: { eventType: string; createdAt: string; processError: string | null }[]
}

export type DraftEmail = {
  id: string
  senderId: string | null
  to: string[]
  cc: string[]
  bcc: string[]
  replyTo: string | null
  subject: string
  htmlBody: string
  textBody: string
  attachmentUploadIds: string[]
}

export async function fetchDomains() {
  return api<{ domains: EligibleDomain[]; source: string }>("/email/domains")
}

export async function fetchSenders(includeInactive = false) {
  const q = includeInactive ? "?includeInactive=true" : ""
  return api<{ senders: EmailSender[] }>(`/email/senders${q}`)
}

export async function createSender(body: {
  displayName: string
  emailAddress: string
  domain: string
  replyTo?: string | null
  isDefault?: boolean
  isActive?: boolean
}) {
  return api<{ sender: EmailSender }>("/email/senders", { method: "POST", body: JSON.stringify(body) })
}

export async function updateSender(
  id: string,
  body: Partial<{
    displayName: string
    emailAddress: string
    domain: string
    replyTo: string | null
    isDefault: boolean
    isActive: boolean
  }>,
) {
  return api<{ sender: EmailSender }>(`/email/senders/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })
}

export async function setDefaultSender(id: string) {
  return api<{ sender: EmailSender }>(`/email/senders/${id}/set-default`, { method: "POST" })
}

export async function setSenderActive(id: string, active: boolean) {
  const path = active ? `/email/senders/${id}/activate` : `/email/senders/${id}/deactivate`
  return api<{ sender: EmailSender }>(path, { method: "POST" })
}

export async function fetchStats() {
  return api<{ stats: EmailCentreStats }>("/email/stats")
}

export async function fetchSent(params: URLSearchParams) {
  return api<{
    emails: SentEmailSummary[]
    pagination: { page: number; pageSize: number; total: number; totalPages: number }
  }>(`/email/sent?${params.toString()}`)
}

export async function fetchSentDetail(id: string) {
  return api<{ email: SentEmailDetail }>(`/email/sent/${id}`)
}

export async function fetchAttachmentDownload(uploadId: string) {
  return api<{ url: string; expiresAt: string }>(`/email/attachments/${uploadId}/download`)
}

export async function sendComposedEmail(
  body: {
    senderId: string
    to: string[]
    cc?: string[]
    bcc?: string[]
    replyTo?: string | null
    subject: string
    htmlBody: string
    textBody?: string
    attachmentUploadIds?: string[]
    draftId?: string
  },
  idempotencyKey: string,
) {
  return api<{ composedEmailId: string; emailJobId: string; status: string }>("/email/compose/send", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Idempotency-Key": idempotencyKey },
  })
}

export async function saveDraft(body: Partial<DraftEmail> & { attachmentUploadIds?: string[] }) {
  return api<{ draft: DraftEmail }>("/email/drafts", { method: "POST", body: JSON.stringify(body) })
}

export async function updateDraft(id: string, body: Partial<DraftEmail> & { attachmentUploadIds?: string[] }) {
  return api<{ draft: DraftEmail }>(`/email/drafts/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })
}

export async function initiateAttachmentUpload(input: {
  fileName: string
  contentType: string
  contentLength: number
}) {
  return api<{
    uploadId: string
    uploadUrl: string
    headers: Record<string, string>
    expiresAt: string
    fileName: string
  }>("/email/attachments/uploads", { method: "POST", body: JSON.stringify(input) })
}

export async function completeAttachmentUpload(uploadId: string, fileName: string) {
  return api<{ uploadId: string; fileName: string; mimeType: string; fileSize: number }>(
    "/email/attachments/uploads/complete",
    { method: "POST", body: JSON.stringify({ uploadId, fileName }) },
  )
}

export async function uploadEmailAttachment(file: File, onProgress?: (pct: number) => void) {
  const intent = await initiateAttachmentUpload({
    fileName: file.name,
    contentType: file.type || "application/octet-stream",
    contentLength: file.size,
  })
  onProgress?.(30)
  const headers = new Headers(intent.headers ?? {})
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", file.type || "application/octet-stream")
  }
  const uploadRes = await fetch(intent.uploadUrl, { method: "PUT", headers, body: file })
  if (!uploadRes.ok) {
    throw new Error("Upload failed.")
  }
  onProgress?.(85)
  const completed = await completeAttachmentUpload(intent.uploadId, intent.fileName)
  onProgress?.(100)
  return completed
}