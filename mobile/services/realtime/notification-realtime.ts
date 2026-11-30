import type { Socket } from "socket.io-client"

import { RealtimeEvents } from "./protocol"

const HEARTBEAT_MS = 25_000

let heartbeatTimer: ReturnType<typeof setInterval> | null = null

type NotificationNewPayload = { id: string }

export function attachNotificationRealtimeHandlers(socket: Socket): void {
  socket.off(RealtimeEvents.notificationNew)
  socket.on(RealtimeEvents.notificationNew, (envelope: { payload?: NotificationNewPayload }) => {
    const inboxId = envelope?.payload?.id
    if (!inboxId) {
      return
    }
    socket.emit(RealtimeEvents.notificationDelivered, { notificationId: inboxId })
  })

  socket.off("connect")
  socket.on("connect", () => {
    socket.emit("presence:heartbeat")
  })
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