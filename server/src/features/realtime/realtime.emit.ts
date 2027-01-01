import { randomUUID } from "node:crypto"

import type { Server } from "socket.io"

import { RealtimeEvents, type RealtimeEnvelope } from "../../realtime/protocol"
import { log } from "../../utils/logger"
import {
  platformNotificationsRoom,
  platformUserRoom,
  schoolAnnouncementsRoom,
  schoolChatConversationRoom,
  schoolNotificationsRoom,
  schoolTransportRoom,
  schoolUserRoom,
} from "../../realtime/rooms/room-manager"
import type { RecipientKind } from "./recipient"

let ioRef: Server | null = null

export function setRealtimeServer(io: Server | null): void {
  ioRef = io
}

export function getRealtimeServer(): Server | null {
  return ioRef
}

function envelope<T>(event: string, payload: T, ctx?: { schoolId?: string; tenantId?: string }): RealtimeEnvelope {
  return {
    eventId: randomUUID(),
    event,
    timestamp: new Date().toISOString(),
    schoolId: ctx?.schoolId,
    tenantId: ctx?.tenantId,
    version: 1,
    payload,
  }
}

export function emitToRecipient(input: {
  kind: RecipientKind
  recipientId: string
  schoolId?: string | null
  tenantId?: string | null
  event: string
  payload: unknown
}): void {
  if (!ioRef) {
    log("warn", "notification emit skipped - socket.io not ready", {
      event: input.event,
      recipientKind: input.kind,
    })
    return
  }
  const message = envelope(input.event, input.payload, {
    schoolId: input.schoolId ?? undefined,
    tenantId: input.tenantId ?? undefined,
  })
  if (input.kind === "platform_admin") {
    const room = platformUserRoom(input.recipientId)
    ioRef.to(room).emit(input.event, message)
    if (input.event === RealtimeEvents.notificationNew) {
      log("info", "notification event emitted", {
        event: input.event,
        recipientKind: input.kind,
        room,
      })
    }
    return
  }
  if (!input.schoolId) {
    log("warn", "notification emit skipped - school context required", {
      event: input.event,
      recipientKind: input.kind,
    })
    return
  }
  const room = schoolUserRoom(input.schoolId, input.recipientId)
  ioRef.to(room).emit(input.event, message)
  if (input.event === RealtimeEvents.notificationNew) {
    log("info", "notification event emitted", {
      event: input.event,
      recipientKind: input.kind,
      room,
    })
  }
}

export function emitSchoolNotificationFeed(schoolId: string, event: string, payload: unknown, tenantId?: string): void {
  if (!ioRef) {
    return
  }
  ioRef.to(schoolNotificationsRoom(schoolId)).emit(event, envelope(event, payload, { schoolId, tenantId }))
}

export function emitSchoolAnnouncements(schoolId: string, event: string, payload: unknown, tenantId?: string): void {
  if (!ioRef) {
    return
  }
  ioRef.to(schoolAnnouncementsRoom(schoolId)).emit(event, envelope(event, payload, { schoolId, tenantId }))
}

export function emitChatConversation(
  schoolId: string,
  conversationId: string,
  event: string,
  payload: unknown,
  tenantId?: string,
): void {
  if (!ioRef) {
    return
  }
  ioRef
    .to(schoolChatConversationRoom(schoolId, conversationId))
    .emit(event, envelope(event, payload, { schoolId, tenantId }))
}

export function emitUnreadCount(
  kind: RecipientKind,
  recipientId: string,
  schoolId: string | null,
  count: number,
  tenantId?: string | null,
): void {
  emitToRecipient({
    kind,
    recipientId,
    schoolId,
    tenantId,
    event: RealtimeEvents.notificationUnreadCount,
    payload: { count },
  })
  if (kind === "platform_admin") {
    ioRef?.to(platformNotificationsRoom()).emit(
      RealtimeEvents.notificationUnreadCount,
      envelope(RealtimeEvents.notificationUnreadCount, { count }),
    )
  } else if (schoolId) {
    emitSchoolNotificationFeed(schoolId, RealtimeEvents.notificationUnreadCount, { count }, tenantId ?? undefined)
  }
}

export function emitSchoolTransport(
  schoolId: string,
  event: string,
  payload: unknown,
  tenantId?: string,
): void {
  if (!ioRef) {
    return
  }
  ioRef.to(schoolTransportRoom(schoolId)).emit(event, envelope(event, payload, { schoolId, tenantId }))
}