import { mobileApi } from "../api/client"
import { normalizeListItems } from "../../lib/normalize-portal-payloads"
import type { NotificationDto } from "./protocol"

export async function fetchNotifications(schoolCode: string, accessToken: string, cursor?: string | null) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""
  const payload = await mobileApi<{ items: NotificationDto[]; nextCursor: string | null }>(
    `/v1/mobile/portal/realtime/notifications${query}`,
    { schoolCode, accessToken },
  )
  return normalizeListItems(payload)
}

export async function fetchUnreadCount(schoolCode: string, accessToken: string) {
  return mobileApi<{ count: number }>("/v1/mobile/portal/realtime/notifications/unread-count", {
    schoolCode,
    accessToken,
  })
}

export async function markNotificationRead(schoolCode: string, accessToken: string, id: string) {
  return mobileApi<{ notification: NotificationDto }>(
    `/v1/mobile/portal/realtime/notifications/${encodeURIComponent(id)}/read`,
    { schoolCode, accessToken, method: "PATCH" },
  )
}

export async function markAllNotificationsRead(schoolCode: string, accessToken: string) {
  return mobileApi<{ readAt: string }>("/v1/mobile/portal/realtime/notifications/read-all", {
    schoolCode,
    accessToken,
    method: "POST",
  })
}