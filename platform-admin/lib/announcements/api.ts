import { api } from "@/lib/api"
import type { AnnouncementAttachmentDto, AnnouncementManagementDto } from "./types"

const base = "/realtime/announcements"

export async function listPlatformAnnouncements() {
  return api<{ items: AnnouncementManagementDto[] }>(`${base}/manage`)
}

export async function getPlatformAnnouncement(id: string) {
  return api<{ item: AnnouncementManagementDto }>(`${base}/manage/${id}`)
}

export async function createPlatformAnnouncement(body: {
  title: string
  body: string
  schoolMode: "all_active" | "selected"
  schoolIds?: string[]
  targeting: { audiences: AnnouncementManagementDto["targeting"]["audiences"] }
}) {
  return api<{ item: AnnouncementManagementDto }>(base, { method: "POST", body: JSON.stringify(body) })
}

export async function updatePlatformAnnouncement(
  id: string,
  body: {
    title?: string
    body?: string
    schoolMode?: "all_active" | "selected"
    schoolIds?: string[]
    targeting?: { audiences: AnnouncementManagementDto["targeting"]["audiences"] }
  },
) {
  return api<{ item: AnnouncementManagementDto }>(`${base}/${id}`, { method: "PATCH", body: JSON.stringify(body) })
}

export async function previewPlatformRecipients(id: string) {
  return api<{ count: number }>(`${base}/${id}/preview-recipients`, { method: "POST", body: "{}" })
}

export async function publishPlatformAnnouncement(id: string) {
  return api<{ item: AnnouncementManagementDto; idempotent: boolean }>(`${base}/${id}/publish`, {
    method: "POST",
    body: "{}",
  })
}

export async function schedulePlatformAnnouncement(id: string, scheduledPublishAt: string) {
  return api<{ item: AnnouncementManagementDto }>(`${base}/${id}/schedule`, {
    method: "POST",
    body: JSON.stringify({ scheduledPublishAt }),
  })
}

export async function archivePlatformAnnouncement(id: string) {
  return api<{ item: AnnouncementManagementDto }>(`${base}/${id}/archive`, { method: "POST", body: "{}" })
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

export async function removeAnnouncementAttachment(announcementId: string, attachmentId: string) {
  return api<{ id: string; removed: boolean }>(`${base}/${announcementId}/attachments/${attachmentId}`, {
    method: "DELETE",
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