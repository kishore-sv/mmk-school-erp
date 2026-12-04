import { io, type Socket } from "socket.io-client"

import { getApiBaseUrl } from "../../config/env"
import { attachMobileChatRealtimeHandlers } from "../chat/chat-realtime"
import { attachAnnouncementRealtimeHandlers } from "./announcement-realtime"
import {
  attachNotificationRealtimeHandlers,
  startPresenceHeartbeat,
  stopPresenceHeartbeat,
} from "./notification-realtime"

let socket: Socket | null = null

/** True after {@link suspendMobileRealtimeForBackground}; cleared on resume. */
let backgroundSuspended = false

export function isMobileRealtimeBackgroundSuspended(): boolean {
  return backgroundSuspended
}

export function connectMobileRealtime(input: {
  accessToken: string
  schoolCode: string
  deviceId: string
}): Socket {
  if (socket?.connected) {
    return socket
  }
  if (socket) {
    socket.auth = {
      app: "mobile",
      token: input.accessToken,
      schoolCode: input.schoolCode,
      deviceId: input.deviceId,
    }
    attachNotificationRealtimeHandlers(socket)
    attachAnnouncementRealtimeHandlers(socket)
    attachMobileChatRealtimeHandlers(socket)
    startPresenceHeartbeat(socket)
    socket.connect()
    return socket
  }
  socket = io(getApiBaseUrl(), {
    path: "/socket.io",
    autoConnect: true,
    reconnection: true,
    transports: ["websocket", "polling"],
    auth: {
      app: "mobile",
      token: input.accessToken,
      schoolCode: input.schoolCode,
      deviceId: input.deviceId,
    },
  })
  attachNotificationRealtimeHandlers(socket)
  attachAnnouncementRealtimeHandlers(socket)
  attachMobileChatRealtimeHandlers(socket)
  startPresenceHeartbeat(socket)
  return socket
}

export function getMobileRealtimeSocket(): Socket | null {
  return socket
}

export function disconnectMobileRealtime(): void {
  stopPresenceHeartbeat()
  backgroundSuspended = false
  socket?.disconnect()
  socket = null
}

/**
 * Drop Socket.IO while backgrounded so the server stops treating this device as "present"
 * and can deliver FCM. Keeps the socket instance for a quick resume on foreground.
 */
export function suspendMobileRealtimeForBackground(): void {
  if (!socket) {
    return
  }
  backgroundSuspended = true
  stopPresenceHeartbeat()
  if (socket.connected) {
    socket.disconnect()
  }
}

export function resumeMobileRealtimeFromBackground(): void {
  if (!socket) {
    return
  }
  backgroundSuspended = false
  attachNotificationRealtimeHandlers(socket)
  attachAnnouncementRealtimeHandlers(socket)
  attachMobileChatRealtimeHandlers(socket)
  startPresenceHeartbeat(socket)
  if (!socket.connected) {
    socket.connect()
  }
}

export function updateMobileRealtimeAuth(
  accessToken: string,
  schoolCode: string,
  deviceId: string,
): void {
  if (!socket) {
    return
  }
  socket.auth = {
    app: "mobile",
    token: accessToken,
    schoolCode,
    deviceId,
  }
  if (socket.connected) {
    socket.disconnect()
    socket.connect()
  }
}