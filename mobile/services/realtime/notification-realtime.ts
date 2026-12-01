import type { Socket } from "socket.io-client"

import { RealtimeEvents, type NotificationDto, type RealtimeEnvelope } from "./protocol"

const HEARTBEAT_MS = 25_000

let heartbeatTimer: ReturnType<typeof setInterval> | null = null

type NotificationListener = () => void
const notificationListeners = new Set<NotificationListener>()

export function subscribeNotificationRealtime(listener: NotificationListener): () => void {
  notificationListeners.add(listener)
  return () => notificationListeners.delete(listener)
}

export function notifyNotificationRealtimeListeners(reason: string): void {
  for (const listener of notificationListeners) {
    listener()
  }
}

type SocketNotificationHandlers = {
  onNew: (envelope: RealtimeEnvelope) => void
  onUnreadCount: () => void
  onConnect: () => void
}

const handlersBySocket = new WeakMap<Socket, SocketNotificationHandlers>()

export function attachNotificationRealtimeHandlers(socket: Socket): void {
  const existing = handlersBySocket.get(socket)
  if (existing) {
    socket.off(RealtimeEvents.notificationNew, existing.onNew)
    socket.off(RealtimeEvents.notificationUnreadCount, existing.onUnreadCount)
    socket.off("connect", existing.onConnect)
    socket.off(RealtimeEvents.connectionReady, existing.onConnect)
  }

  const onNew = (envelope: RealtimeEnvelope) => {
    const payload = envelope?.payload as NotificationDto | undefined
    const inboxId = payload?.id
    if (inboxId) {
      socket.emit(RealtimeEvents.notificationDelivered, { notificationId: inboxId })
    }
    notifyNotificationRealtimeListeners("notification:new")
  }

  const onUnreadCount = () => {
    notifyNotificationRealtimeListeners("notification:unread-count")
  }

  const onConnect = () => {
    socket.emit("presence:heartbeat")
    notifyNotificationRealtimeListeners("reconcile")
  }

  const handlers: SocketNotificationHandlers = { onNew, onUnreadCount, onConnect }
  handlersBySocket.set(socket, handlers)

  socket.on(RealtimeEvents.notificationNew, onNew)
  socket.on(RealtimeEvents.notificationUnreadCount, onUnreadCount)
  socket.on("connect", onConnect)
  socket.on(RealtimeEvents.connectionReady, onConnect)
}

export function startPresenceHeartbeat(socket: Socket): void {
  stopPresenceHeartbeat()
  heartbeatTimer = setInterval(() => {
    if (socket.connected) {
      socket.emit("presence:heartbeat")
    }
  }, HEARTBEAT_MS)
}

export function stopPresenceHeartbeat(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
}