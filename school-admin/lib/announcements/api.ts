import { api } from "@/lib/api"
import type { AnnouncementAttachmentDto, AnnouncementInboxDto, AnnouncementManagementDto } from "./types"

const base = "/realtime/announcements"

export async function listSchoolAnnouncements() {
  return api<{ items: AnnouncementManagementDto[] }>(`${base}/manage`)
}

export async function getSchoolAnnouncement(id: string) {
  return api<{ item: AnnouncementManagementDto }>(`${base}/manage/${id}`)
}

export async function createSchoolAnnouncement(body: {
  title: string
  body: string
  targeting: {
    audiences: AnnouncementManagementDto["targeting"]["audiences"]
    classSections?: AnnouncementManagementDto["targeting"]["classSections"]
  }
}) {
  return api<{ item: AnnouncementManagementDto }>(base, { method: "POST", body: JSON.stringify(body) })
}

export async function updateSchoolAnnouncement(
  id: string,
  body: {
    title?: string
    body?: string
    targeting?: {
      audiences: AnnouncementManagementDto["targeting"]["audiences"]
      classSections?: AnnouncementManagementDto["targeting"]["classSections"]
    }
  },
) {
  return api<{ item: AnnouncementManagementDto }>(`${base}/${id}`, { method: "PATCH", body: JSON.stringify(body) })
}

export async function previewSchoolRecipients(id: string) {
  return api<{ count: number }>(`${base}/${id}/preview-recipients`, { method: "POST", body: "{}" })
}

export async function publishSchoolAnnouncement(id: string) {
  return api<{ item: AnnouncementManagementDto; idempotent: boolean }>(`${base}/${id}/publish`, {
    method: "POST",
    body: "{}",
  })
}

export async function scheduleSchoolAnnouncement(id: string, scheduledPublishAt: string) {
  return api<{ item: AnnouncementManagementDto }>(`${base}/${id}/schedule`, {
    method: "POST",
    body: JSON.stringify({ scheduledPublishAt }),
  })
}

export async function archiveSchoolAnnouncement(id: string) {
  return api<{ item: AnnouncementManagementDto }>(`${base}/${id}/archive`, { method: "POST", body: "{}" })
}

export async function listAnnouncementInbox(cursor?: string | null) {
  const suffix = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""
  return api<{ items: AnnouncementInboxDto[]; nextCursor: string | null }>(`${base}/inbox${suffix}`)
}

export async function inboxUnreadCount() {
  return api<{ count: number }>(`${base}/inbox/unread-count`)
}

export async function getInboxAnnouncement(inboxId: string) {
  return api<{ item: AnnouncementInboxDto }>(`${base}/inbox/${inboxId}`)
}

export async function markInboxRead(inboxId: string) {
  return api<{ readAt: string | null }>(`${base}/inbox/${inboxId}/read`, { method: "PATCH" })
}

export async function markAllInboxRead() {
  return api<{ readAt: string }>(`${base}/inbox/read-all`, { method: "POST", body: "{}" })
}

export async function downloadInboxAttachment(announcementId: string, attachmentId: string) {
  return api<{ url: string; expiresInSeconds: number; displayName: string }>(
    `${base}/${announcementId}/attachments/${attachmentId}/download`,
  )
}

export async function attachmentUploadIntent(
  announcementId: string,
  input: { contentType: string; contentLength: number; displayName: string },
) {
  return api<{
    uploadId: string
    presigned: { url: string; headers?: Record<string, string> }
    displayName: string
  }>(`${base}/${announcementId}/attachments/intent`, {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function completeAttachmentUpload(announcementId: string, uploadId: string) {
  return api<{ uploadId: string; status: "completed" }>(
    `${base}/${announcementId}/attachments/uploads/${uploadId}/complete`,
    { method: "POST", body: "{}" },
  )
}

export async function attachUploadToAnnouncement(announcementId: string, uploadId: string, displayName: string) {
  return api<{ item: AnnouncementAttachmentDto }>(`${base}/${announcementId}/attachments`, {
    method: "POST",
    body: JSON.stringify({ uploadId, displayName }),
  })
}

export type AnnouncementFooterSettingsDto = {
  enabled: boolean
  bodyText: string | null
  imageStorageUploadId: string | null
  imageUrl: string | null
}

export async function getAnnouncementFooterSettings() {
  return api<{ settings: AnnouncementFooterSettingsDto }>(`${base}/footer/settings`)
}

export async function updateAnnouncementFooterSettings(body: {
  enabled: boolean
  bodyText: string | null
  imageStorageUploadId?: string | null
  clearImage?: boolean
}) {
  return api<{ settings: AnnouncementFooterSettingsDto }>(`${base}/footer/settings`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })
}

export async function footerImageUploadIntent(input: { contentType: string; contentLength: number }) {
  return api<{
    uploadId: string
    presigned: { url: string; headers?: Record<string, string> }
  }>(`${base}/footer/image/intent`, { method: "POST", body: JSON.stringify(input) })
}

export async function completeFooterImageUpload(uploadId: string) {
  return api<{ uploadId: string; status: "completed" }>(`${base}/footer/image/${uploadId}/complete`, {
    method: "POST",
    body: "{}",
  })
}

export async function removeAnnouncementAttachment(announcementId: string, attachmentId: string) {
  return api<{ id: string; removed: boolean }>(`${base}/${announcementId}/attachments/${attachmentId}`, {
    method: "DELETE",
  })
}