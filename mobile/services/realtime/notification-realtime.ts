import type { Socket } from "socket.io-client"

const NOTIFICATION_NEW = "notification:new"
const NOTIFICATION_DELIVERED = "notification:delivered"

const HEARTBEAT_MS = 25_000

let heartbeatTimer: ReturnType<typeof setInterval> | null = null

type NotificationNewPayload = { id: string }

export function attachNotificationRealtimeHandlers(socket: Socket): void {
  socket.off(NOTIFICATION_NEW)
  socket.on(NOTIFICATION_NEW, (envelope: { payload?: NotificationNewPayload }) => {
    const inboxId = envelope?.payload?.id
    if (!inboxId) {
      return
    }
    socket.emit(NOTIFICATION_DELIVERED, { notificationId: inboxId })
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