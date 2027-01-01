import type { RealtimeClientApp } from "../protocol"

export function schoolUserRoom(schoolId: string, userId: string): string {
  return `school:${schoolId}:user:${userId}`
}

export function schoolNotificationsRoom(schoolId: string): string {
  return `school:${schoolId}:notifications`
}

export function schoolAnnouncementsRoom(schoolId: string): string {
  return `school:${schoolId}:announcements`
}

export function schoolTransportRoom(schoolId: string): string {
  return `school:${schoolId}:transport`
}

export function schoolChatConversationRoom(schoolId: string, conversationId: string): string {
  return `school:${schoolId}:chat:conversation:${conversationId}`
}

export function platformUserRoom(userId: string): string {
  return `platform:user:${userId}`
}

export function platformNotificationsRoom(): string {
  return `platform:notifications`
}

const ALLOWED_PREFIXES = [
  "school:",
  "platform:user:",
  "platform:notifications",
] as const

export function isJoinableServerRoom(room: string): boolean {
  return ALLOWED_PREFIXES.some((prefix) => room === prefix || room.startsWith(prefix))
}

export function roomsForPrincipal(input: {
  app: RealtimeClientApp
  userId: string
  schoolId?: string | null
  conversationIds?: string[]
}): string[] {
  const rooms: string[] = []
  if (input.app === "platform_admin") {
    rooms.push(platformUserRoom(input.userId), platformNotificationsRoom())
    return rooms
  }
  if (!input.schoolId) {
    return rooms
  }
  rooms.push(
    schoolUserRoom(input.schoolId, input.userId),
    schoolNotificationsRoom(input.schoolId),
    schoolAnnouncementsRoom(input.schoolId),
    schoolTransportRoom(input.schoolId),
  )
  for (const conversationId of input.conversationIds ?? []) {
    rooms.push(schoolChatConversationRoom(input.schoolId, conversationId))
  }
  return rooms
}