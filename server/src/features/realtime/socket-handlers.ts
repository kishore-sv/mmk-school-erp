import { randomUUID } from "node:crypto"
import type { Server, Socket } from "socket.io"
import { z } from "zod"

import { RealtimeEvents, type ConnectionErrorPayload, type ConnectionReadyPayload } from "../../realtime/protocol"
import type { SocketPrincipal } from "../../realtime/socket-types"
import { registerConnection, unregisterConnection } from "../../realtime/connection-manager"
import {
  registerDevicePresence,
  removeDeviceSocketPresence,
  touchDevicePresence,
} from "../../realtime/presence/redis-presence"
import { acknowledgeNotificationDelivered } from "./notifications/delivery-acknowledgement"
import { recipientKindForSocket } from "../../realtime/presence/recipient-kind"
import { isJoinableServerRoom } from "../../realtime/rooms/room-manager"
import { recipientKindForPrincipal } from "./recipient"
import * as chat from "./chat.service"
import * as notifications from "./notifications.service"
import { log } from "../../utils/logger"

const typingTimers = new Map<string, ReturnType<typeof setTimeout>>()

const sendSchema = z.object({
  conversationId: z.string().uuid(),
  body: z.string().min(1).max(8000),
  idempotencyKey: z.string().min(8).max(128),
  clientMessageId: z.string().max(128).optional(),
})

function principal(socket: Socket): SocketPrincipal | null {
  return socket.data.principal ?? null
}

export function registerRealtimeSocketHandlers(io: Server): void {
  io.on("connection", (socket) => {
    const authPrincipal = principal(socket)
    if (!authPrincipal) {
      socket.disconnect(true)
      return
    }
    registerConnection(socket, authPrincipal)
    const recipientKind = recipientKindForSocket(authPrincipal)
    if (recipientKind) {
      void registerDevicePresence({
        kind: recipientKind,
        recipientUserId: authPrincipal.userId,
        deviceId: authPrincipal.deviceId,
        socketId: socket.id,
        app: authPrincipal.app,
        schoolId: authPrincipal.schoolId,
        tenantId: authPrincipal.tenantId,
      })
    }

    const ready: ConnectionReadyPayload = {
      socketId: socket.id,
      userId: authPrincipal.userId,
      app: authPrincipal.app,
    }
    socket.emit(RealtimeEvents.connectionReady, {
      eventId: randomUUID(),
      event: RealtimeEvents.connectionReady,
      timestamp: new Date().toISOString(),
      schoolId: authPrincipal.schoolId ?? undefined,
      tenantId: authPrincipal.tenantId ?? undefined,
      version: 1 as const,
      payload: ready,
    })

    socket.on("disconnect", () => {
      if (recipientKind) {
        void removeDeviceSocketPresence(
          recipientKind,
          authPrincipal.userId,
          authPrincipal.deviceId,
          socket.id,
        )
      }
      unregisterConnection(socket.id)
      const key = `${socket.id}:typing`
      const timer = typingTimers.get(key)
      if (timer) {
        clearTimeout(timer)
        typingTimers.delete(key)
      }
    })

    socket.on(RealtimeEvents.chatMessageSend, async (raw, ack) => {
      const auth = principal(socket)
      if (!auth?.schoolId || !auth.tenantId) {
        const err: ConnectionErrorPayload = { code: "FORBIDDEN", message: "School context is required." }
        socket.emit(RealtimeEvents.chatMessageError, err)
        ack?.({ ok: false, error: err })
        return
      }
      const kind = recipientKindForPrincipal(auth)
      if (!kind || kind === "platform_admin") {
        const err: ConnectionErrorPayload = { code: "FORBIDDEN", message: "Chat is not available for this session." }
        ack?.({ ok: false, error: err })
        return
      }
      try {
        const input = sendSchema.parse(raw)
        const result = await chat.sendMessage({
          schoolId: auth.schoolId,
          tenantId: auth.tenantId,
          conversationId: input.conversationId,
          senderKind: kind,
          senderId: auth.userId,
          body: input.body,
          idempotencyKey: input.idempotencyKey,
          clientMessageId: input.clientMessageId,
        })
        ack?.({
          ok: true,
          event: RealtimeEvents.chatMessageAck,
          payload: { clientMessageId: input.clientMessageId, message: result.message },
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : "Send failed."
        log("warn", "chat message send failed", { socketId: socket.id, message })
        ack?.({ ok: false, error: { code: "SEND_FAILED", message } })
      }
    })

    const typingSchema = z.object({ conversationId: z.string().uuid() })

    socket.on(RealtimeEvents.chatTypingStart, async (raw) => {
      const auth = principal(socket)
      if (!auth?.schoolId) {
        return
      }
      const input = typingSchema.safeParse(raw)
      if (!input.success) {
        return
      }
      const kind = recipientKindForPrincipal(auth)
      if (!kind || kind === "platform_admin" || kind === "school_admin") {
        return
      }
      try {
        await chat.listMessages({
          schoolId: auth.schoolId,
          conversationId: input.data.conversationId,
          kind,
          recipientId: auth.userId,
          limit: 1,
        })
      } catch {
        return
      }
      socket
        .to(`school:${auth.schoolId}:chat:conversation:${input.data.conversationId}`)
        .emit(RealtimeEvents.chatTypingStart, {
          conversationId: input.data.conversationId,
          userId: auth.userId,
        })
    })

    socket.on(RealtimeEvents.chatTypingStop, async (raw) => {
      const auth = principal(socket)
      if (!auth?.schoolId) {
        return
      }
      const input = typingSchema.safeParse(raw)
      if (!input.success) {
        return
      }
      const kind = recipientKindForPrincipal(auth)
      if (!kind || kind === "platform_admin" || kind === "school_admin") {
        return
      }
      try {
        await chat.listMessages({
          schoolId: auth.schoolId,
          conversationId: input.data.conversationId,
          kind,
          recipientId: auth.userId,
          limit: 1,
        })
      } catch {
        return
      }
      socket
        .to(`school:${auth.schoolId}:chat:conversation:${input.data.conversationId}`)
        .emit(RealtimeEvents.chatTypingStop, {
          conversationId: input.data.conversationId,
          userId: auth.userId,
        })
    })

    socket.on(RealtimeEvents.notificationDelivered, async (raw, ack) => {
      const auth = principal(socket)
      if (!auth) {
        ack?.({ ok: false })
        return
      }
      const parsed = z.object({ notificationId: z.string().uuid() }).safeParse(raw)
      if (!parsed.success) {
        ack?.({ ok: false })
        return
      }
      const ok = await acknowledgeNotificationDelivered(auth, parsed.data.notificationId)
      ack?.({ ok })
    })

    socket.on("presence:heartbeat", () => {
      const auth = principal(socket)
      if (!auth) {
        return
      }
      const kind = recipientKindForSocket(auth)
      if (!kind) {
        return
      }
      void touchDevicePresence(kind, auth.userId, auth.deviceId, socket.id)
    })

    socket.on(RealtimeEvents.notificationRead, async (raw, ack) => {
      const auth = principal(socket)
      if (!auth) {
        return
      }
      const kind = recipientKindForPrincipal(auth)
      if (!kind) {
        return
      }
      const parsed = z.object({ notificationId: z.string().uuid() }).safeParse(raw)
      if (!parsed.success) {
        return
      }
      try {
        const row = await notifications.markRead({
          kind,
          recipientId: auth.userId,
          schoolId: auth.schoolId,
          notificationId: parsed.data.notificationId,
        })
        ack?.({ ok: Boolean(row) })
      } catch {
        ack?.({ ok: false })
      }
    })

    socket.on("chat:conversation:join", async (raw, ack) => {
      const auth = principal(socket)
      if (!auth?.schoolId) {
        ack?.({ ok: false })
        return
      }
      const parsed = z.object({ conversationId: z.string().uuid() }).safeParse(raw)
      if (!parsed.success) {
        ack?.({ ok: false })
        return
      }
      const room = `school:${auth.schoolId}:chat:conversation:${parsed.data.conversationId}`
      if (!isJoinableServerRoom(room)) {
        ack?.({ ok: false })
        return
      }
      try {
        const kind = recipientKindForPrincipal(auth)
        if (!kind || kind === "platform_admin") {
          ack?.({ ok: false })
          return
        }
        await chat.listMessages({
          schoolId: auth.schoolId,
          conversationId: parsed.data.conversationId,
          kind,
          recipientId: auth.userId,
          limit: 1,
        })
        await socket.join(room)
        ack?.({ ok: true, room })
      } catch {
        ack?.({ ok: false })
      }
    })
  })
}