/** Mirrored from server/src/realtime/protocol.ts */
export const RealtimeEvents = {
  connectionReady: "connection:ready",
  connectionError: "connection:error",
  notificationNew: "notification:new",
  notificationUnreadCount: "notification:unread-count",
  notificationDelivered: "notification:delivered",
  notificationRead: "notification:read",
  notificationUpdated: "notification:updated",
} as const

export type RealtimeClientApp = "platform_admin" | "school_admin" | "portal" | "mobile"

export type RealtimeEnvelope<T extends string = string, P = unknown> = {
  eventId: string
  event: T
  timestamp: string
  schoolId?: string
  tenantId?: string
  version: 1
  payload: P
}

export type NotificationDto = {
  id: string
  title: string
  body: string
  readAt: string | null
  createdAt: string
  metadata: Record<string, unknown>
  type?: string
  category?: string
  priority?: string
  iconKey?: string
  actionKey?: string | null
}