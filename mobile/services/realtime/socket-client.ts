import { io, type Socket } from "socket.io-client"

import { getApiBaseUrl } from "../../config/env"
import {
  attachNotificationRealtimeHandlers,
  startPresenceHeartbeat,
  stopPresenceHeartbeat,
} from "./notification-realtime"

let socket: Socket | null = null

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
  startPresenceHeartbeat(socket)
  return socket
}

export function getMobileRealtimeSocket(): Socket | null {
  return socket
}

export function disconnectMobileRealtime(): void {
  stopPresenceHeartbeat()
  socket?.disconnect()
  socket = null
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