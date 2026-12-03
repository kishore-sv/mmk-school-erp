import { mobileApi } from "../api/client"
import { normalizeListItems } from "../../lib/normalize-portal-payloads"
import type { AnnouncementInboxDto } from "../../types/announcements"

const base = "/v1/mobile/portal/realtime/announcements"

export async function listAnnouncementInbox(schoolCode: string, accessToken: string, cursor?: string | null) {
  const suffix = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""
  const payload = await mobileApi<{ items: AnnouncementInboxDto[]; nextCursor: string | null }>(`${base}/inbox${suffix}`, {
    schoolCode,
    accessToken,
  })
  return normalizeListItems(payload)
}

export async function inboxUnreadCount(schoolCode: string, accessToken: string) {
  return mobileApi<{ count: number }>(`${base}/inbox/unread-count`, { schoolCode, accessToken })
}

export async function getInboxAnnouncement(schoolCode: string, accessToken: string, inboxId: string) {
  return mobileApi<{ item: AnnouncementInboxDto }>(`${base}/inbox/${encodeURIComponent(inboxId)}`, {
    schoolCode,
    accessToken,
  })
}

export async function markInboxRead(schoolCode: string, accessToken: string, inboxId: string) {
  return mobileApi<{ readAt: string | null }>(`${base}/inbox/${encodeURIComponent(inboxId)}/read`, {
    schoolCode,
    accessToken,
    method: "PATCH",
  })
}

export async function markAllInboxRead(schoolCode: string, accessToken: string) {
  return mobileApi<{ readAt: string }>(`${base}/inbox/read-all`, {
    schoolCode,
    accessToken,
    method: "POST",
    body: "{}",
  })
}

export async function downloadInboxAttachment(
  schoolCode: string,
  accessToken: string,
  announcementId: string,
  attachmentId: string,
) {
  return mobileApi<{ url: string; expiresInSeconds: number; displayName: string }>(
    `${base}/${encodeURIComponent(announcementId)}/attachments/${encodeURIComponent(attachmentId)}/download`,
    { schoolCode, accessToken },
  )
}