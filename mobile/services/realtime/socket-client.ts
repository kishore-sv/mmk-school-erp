import { io, type Socket } from "socket.io-client"

import { getApiBaseUrl } from "../../config/env"

let socket: Socket | null = null

export function connectMobileRealtime(input: {
  accessToken: string
  schoolCode: string
}): Socket {
  if (socket?.connected) {
    return socket
  }
  if (socket) {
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
    },
  })
  return socket
}

export function disconnectMobileRealtime(): void {
  socket?.disconnect()
  socket = null
}

export function updateMobileRealtimeAuth(accessToken: string, schoolCode: string): void {
  if (!socket) {
    return
  }
  socket.auth = {
    app: "mobile",
    token: accessToken,
    schoolCode,
  }
  if (socket.connected) {
    socket.disconnect()
    socket.connect()
  }
}