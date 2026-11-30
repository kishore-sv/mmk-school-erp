import { portalApi } from "@/lib/api"
import type { AnnouncementInboxDto } from "./types"

const base = "/realtime/announcements"

export async function listAnnouncementInbox(cursor?: string | null) {
  const suffix = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""
  return portalApi<{ items: AnnouncementInboxDto[]; nextCursor: string | null }>(`${base}/inbox${suffix}`)
}

export async function inboxUnreadCount() {
  return portalApi<{ count: number }>(`${base}/inbox/unread-count`)
}

export async function getInboxAnnouncement(inboxId: string) {
  return portalApi<{ item: AnnouncementInboxDto }>(`${base}/inbox/${inboxId}`)
}

export async function markInboxRead(inboxId: string) {
  return portalApi<{ readAt: string | null }>(`${base}/inbox/${inboxId}/read`, { method: "PATCH" })
}

export async function markAllInboxRead() {
  return portalApi<{ readAt: string }>(`${base}/inbox/read-all`, { method: "POST", body: "{}" })
}

export async function downloadInboxAttachment(announcementId: string, attachmentId: string) {
  return portalApi<{ url: string; expiresInSeconds: number; displayName: string }>(
    `${base}/${announcementId}/attachments/${attachmentId}/download`,
  )
}