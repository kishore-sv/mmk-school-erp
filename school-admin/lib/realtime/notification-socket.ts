import type { Socket } from "socket.io-client"

import { RealtimeEvents, type NotificationDto, type RealtimeEnvelope } from "./protocol"

export const NOTIFICATION_CHANGED_EVENT = "mmk:notifications-changed"
export const NOTIFICATION_RECONCILE_EVENT = "mmk:notifications-reconcile"

type NotificationHandlers = {
  onNew: (envelope: RealtimeEnvelope) => void
  onUnreadCount: (envelope: RealtimeEnvelope) => void
  onReconcile: () => void
}

const handlersBySocket = new WeakMap<Socket, NotificationHandlers>()

function dispatchChanged(reason: string) {
  if (typeof window === "undefined") {
    return
  }
  window.dispatchEvent(new CustomEvent(NOTIFICATION_CHANGED_EVENT, { detail: { reason } }))
}

function dispatchReconcile() {
  if (typeof window === "undefined") {
    return
  }
  window.dispatchEvent(new CustomEvent(NOTIFICATION_RECONCILE_EVENT))
}

/** Register notification listeners once per socket instance; safe across reconnect. */
export function bindNotificationSocketListeners(socket: Socket): void {
  if (handlersBySocket.has(socket)) {
    return
  }

  const onNew = (envelope: RealtimeEnvelope) => {
    const payload = envelope?.payload as NotificationDto | undefined
    if (!payload?.id) {
      return
    }
    socket.emit(RealtimeEvents.notificationDelivered, { notificationId: payload.id })
    dispatchChanged("notification:new")
  }

  const onUnreadCount = () => {
    dispatchChanged("notification:unread-count")
  }

  const onReconcile = () => {
    dispatchReconcile()
  }

  const handlers: NotificationHandlers = { onNew, onUnreadCount, onReconcile }
  handlersBySocket.set(socket, handlers)

  socket.on(RealtimeEvents.notificationNew, onNew)
  socket.on(RealtimeEvents.notificationUnreadCount, onUnreadCount)
  socket.on(RealtimeEvents.connectionReady, onReconcile)
  socket.on("connect", onReconcile)
}

export function unbindNotificationSocketListeners(socket: Socket): void {
  const handlers = handlersBySocket.get(socket)
  if (!handlers) {
    return
  }
  socket.off(RealtimeEvents.notificationNew, handlers.onNew)
  socket.off(RealtimeEvents.notificationUnreadCount, handlers.onUnreadCount)
  socket.off(RealtimeEvents.connectionReady, handlers.onReconcile)
  socket.off("connect", handlers.onReconcile)
  handlersBySocket.delete(socket)
}