import { AppState } from "react-native"
import type { Socket } from "socket.io-client"

import { RealtimeEvents, type NotificationDto, type RealtimeEnvelope } from "./protocol"

const HEARTBEAT_MS = 25_000

let heartbeatTimer: ReturnType<typeof setInterval> | null = null

export type NotificationRealtimeReason =
  | "notification:new"
  | "notification:unread-count"
  | "notification:reconcile"

type NotificationListener = (reason: NotificationRealtimeReason) => void
const notificationListeners = new Set<NotificationListener>()

type NotificationNewListener = (payload: NotificationDto) => void
const notificationNewListeners = new Set<NotificationNewListener>()

export function subscribeNotificationRealtime(listener: NotificationListener): () => void {
  notificationListeners.add(listener)
  return () => notificationListeners.delete(listener)
}

export function subscribeNotificationNew(listener: NotificationNewListener): () => void {
  notificationNewListeners.add(listener)
  return () => notificationNewListeners.delete(listener)
}

export function notifyNotificationRealtimeListeners(reason: NotificationRealtimeReason): void {
  for (const listener of notificationListeners) {
    listener(reason)
  }
}

function notifyNotificationNewListeners(payload: NotificationDto): void {
  for (const listener of notificationNewListeners) {
    listener(payload)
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
    // Only ack in-app delivery when the user can see the app — otherwise the server
    // marks the notification acknowledged and suppresses FCM while the phone is locked.
    if (inboxId && AppState.currentState === "active") {
      socket.emit(RealtimeEvents.notificationDelivered, { notificationId: inboxId })
    }
    if (payload?.id) {
      notifyNotificationNewListeners(payload)
    }
    notifyNotificationRealtimeListeners("notification:new")
  }

  const onUnreadCount = () => {
    notifyNotificationRealtimeListeners("notification:unread-count")
  }

  const onConnect = () => {
    socket.emit("presence:heartbeat")
    notifyNotificationRealtimeListeners("notification:reconcile")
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