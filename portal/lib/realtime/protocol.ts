/** Mirrored from server/src/realtime/protocol.ts */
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
  notificationDelivered: "notification:delivered",
  announcementNew: "announcement:new",
  announcementUpdated: "announcement:updated",
  announcementArchived: "announcement:archived",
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

export type ChatMessageDto = {
  id: string
  conversationId: string
  body: string
  senderKind: string
  senderId: string
  createdAt: string
  idempotencyKey: string
}

export type ChatMessageSendPayload = {
  conversationId: string
  body: string
  idempotencyKey: string
  clientMessageId?: string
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
  type?: string
  category?: string
  priority?: string
  iconKey?: string
  actionKey?: string | null
}