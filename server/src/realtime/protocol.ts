/**
 * Canonical real-time event protocol (mirrored in each client application under lib/realtime).
 */

export const RealtimeEvents = {
  connectionReady: "connection:ready",
  connectionError: "connection:error",

  chatMessageSend: "chat:message:send",
  chatMessageNew: "chat:message:new",
  chatMessageAck: "chat:message:ack",
  chatMessageError: "chat:message:error",
  chatTypingStart: "chat:typing:start",
  chatTypingStop: "chat:typing:stop",
  chatReadUpdate: "chat:read:update",
  chatParticipantsUpdate: "chat:participants:update",

  notificationNew: "notification:new",
  notificationUnreadCount: "notification:unread-count",
  notificationRead: "notification:read",
  notificationDelivered: "notification:delivered",
  notificationUpdated: "notification:updated",

  announcementNew: "announcement:new",
  announcementUpdated: "announcement:updated",
  announcementArchived: "announcement:archived",

  transportLocationUpdated: "transport:location:updated",
  transportStopEvent: "transport:stop:event",
  transportTripUpdated: "transport:trip:updated",
} as const

export type RealtimeEventName = (typeof RealtimeEvents)[keyof typeof RealtimeEvents]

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

export type ConnectionReadyPayload = {
  socketId: string
  userId: string
  app: RealtimeClientApp
}

export type ConnectionErrorPayload = {
  code: string
  message: string
}

export type ChatMessageSendPayload = {
  conversationId: string
  body: string
  idempotencyKey: string
  clientMessageId?: string
}

export type ChatMessageDto = {
  id: string
  conversationId: string
  body: string
  senderKind: string
  senderId: string
  createdAt: string
  idempotencyKey: string
}

export type ChatMessageAckPayload = {
  clientMessageId?: string
  message: ChatMessageDto
}

export type ChatMessageErrorPayload = {
  clientMessageId?: string
  code: string
  message: string
}

export type ChatTypingPayload = {
  conversationId: string
}

export type ChatReadUpdatePayload = {
  conversationId: string
  messageId: string
  readerId: string
  readAt: string
}

export type ChatParticipantsUpdatePayload = {
  conversationId: string
  memberCount: number
}

export type NotificationDto = {
  id: string
  title: string
  body: string
  readAt: string | null
  createdAt: string
  metadata: Record<string, unknown>
  /** Optional Phase A fields; existing clients may ignore. */
  type?: string
  category?: string
  priority?: string
  iconKey?: string
  actionKey?: string | null
}

export type NotificationNewPayload = NotificationDto

export type NotificationUnreadCountPayload = {
  count: number
}

export type NotificationReadPayload = {
  notificationId: string
  readAt: string
}

export type AnnouncementDto = {
  id: string
  title: string
  body: string
  status: "draft" | "scheduled" | "published" | "archived"
  publishedAt: string | null
  archivedAt: string | null
  updatedAt: string
}