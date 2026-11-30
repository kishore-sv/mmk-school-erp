import { portalApi } from "@/lib/api"
import type { NotificationDto } from "./protocol"

export async function fetchNotifications(cursor?: string | null) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""
  return portalApi<{ items: NotificationDto[]; nextCursor: string | null }>(`/realtime/notifications${query}`)
}

export async function fetchUnreadCount() {
  return portalApi<{ count: number }>("/realtime/notifications/unread-count")
}

export async function markNotificationRead(id: string) {
  return portalApi<{ notification: NotificationDto }>(`/realtime/notifications/${id}/read`, { method: "PATCH" })
}

export async function markAllNotificationsRead() {
  return portalApi<{ readAt: string }>("/realtime/notifications/read-all", { method: "POST" })
}